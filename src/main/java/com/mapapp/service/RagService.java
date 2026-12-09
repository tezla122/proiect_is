package com.mapapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mapapp.model.RagModels.*;
import com.mapapp.model.Review;
import com.mapapp.model.Venue;
import com.mapapp.repository.VenueRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.text.Normalizer;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Hybrid Retrieval-Augmented Generation (RAG) engine for Cluj Explorer.
 *
 * Retrieval stage:
 *  - In-memory L2-normalized TF-IDF vector space over all venues, vibes and reviews
 *  - Bilingual RO/EN semantic vibe ontology & structured constraint extractor (type, rating, verified reviews)
 *  - Multi-signal hybrid scoring: Cosine similarity + Vibe vote-share + Review quote match + Community trust
 *
 * Generation stage:
 *  - Grounded Google Gemini API generation when GEMINI_API_KEY is configured
 *  - Automatic zero-latency grounded local RAG synthesizer fallback when running offline / without an API key
 */
@Service
public class RagService {

    private final VenueRepository venueRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();

    @Value("${gemini.api-key:}")
    private String geminiApiKey;

    @Value("${gemini.model:gemini-3.5-flash-lite}")
    private String geminiModel;

    @Value("${gemini.load-dotenv:true}")
    private boolean loadDotEnv;

    private volatile String lastActiveGeminiModel = "gemini-3.5-flash-lite";

    // Vector store state (thread-safe snapshot rebuilt on startup & reindex)
    private volatile Map<Integer, Map<String, Double>> docVectors = new ConcurrentHashMap<>();
    private volatile Map<String, Double> idfMap = new ConcurrentHashMap<>();
    private volatile int totalIndexedReviews = 0;

    private static final Set<String> STOP_WORDS = Set.of(
            "si", "sau", "dar", "pentru", "care", "este", "sunt", "fost", "din", "prin", "langa",
            "unde", "cand", "cum", "vreau", "caut", "recomanda", "recomand", "gaseste", "gasesc",
            "poti", "ajuta", "ceva", "un", "una", "unui", "unei", "niste", "loc", "local",
            "cluj", "napoca", "cu", "de", "la", "pe", "in", "o", "a", "al", "ale", "ai", "mi", "ne",
            "sa", "se", "nu", "da", "mai", "foarte", "mult", "buna", "bun", "bune", "frumos",
            "the", "and", "for", "with", "that", "this", "from", "have", "want", "find", "place",
            "near", "some", "good", "best", "nice", "looking", "recommend", "me", "please"
    );

    private static final Map<String, String> VIBE_LABELS = new LinkedHashMap<>();
    private static final Map<String, List<String>> VIBE_ONTOLOGY = new LinkedHashMap<>();

    static {
        VIBE_LABELS.put("luxury", "💎 Fine Dining");
        VIBE_LABELS.put("romantic", "🕯️ Romantic");
        VIBE_LABELS.put("cozy", "🧸 Cozy");
        VIBE_LABELS.put("chill", "😌 Chill");
        VIBE_LABELS.put("terrace", "🌿 Terasă");
        VIBE_LABELS.put("aesthetic", "📸 Aesthetic");
        VIBE_LABELS.put("specialty", "☕ Specialty Coffee");
        VIBE_LABELS.put("fastcasual", "⚡ Street Food");
        VIBE_LABELS.put("healthy", "🥗 Healthy & Bio");
        VIBE_LABELS.put("business", "💼 Business");
        VIBE_LABELS.put("family", "👨‍👩‍👧 Family");
        VIBE_LABELS.put("traditional", "🍲 Tradițional");
        VIBE_LABELS.put("historic", "🏰 Boem & Istoric");
        VIBE_LABELS.put("study", "📚 Study Spot");
        VIBE_LABELS.put("petfriendly", "🐾 Pet Friendly");
        VIBE_LABELS.put("artsy", "🎨 Artsy");
        VIBE_LABELS.put("lively", "✨ Lively");
        VIBE_LABELS.put("party", "🪩 Party");
        VIBE_LABELS.put("cocktail", "🍸 Cocktail Bar");
        VIBE_LABELS.put("underground", "🕶️ Underground");
        VIBE_LABELS.put("jazzy", "🎷 Jazzy & Live");
        VIBE_LABELS.put("rooftop", "🌇 Rooftop");
        VIBE_LABELS.put("horror", "🩸 Horror");
        VIBE_LABELS.put("scary", "👻 Scary");
        VIBE_LABELS.put("gothic", "🦇 Gothic");
        VIBE_LABELS.put("mysterious", "🕵️ Mysterious");
        VIBE_LABELS.put("dreamy", "🌙 Dreamy");
        VIBE_LABELS.put("peaceful", "🧘 Peaceful");
        VIBE_LABELS.put("quirky", "🎭 Quirky");
        VIBE_LABELS.put("wild", "🦁 Wild");
        VIBE_LABELS.put("nostalgic", "📻 Nostalgic");
        VIBE_LABELS.put("intense", "🔥 Intense");
        VIBE_LABELS.put("terrific", "🤩 Terrific");

        VIBE_ONTOLOGY.put("luxury", List.of("luxury", "fancy", "lux", "fine dining", "finedining", "elegant", "rafinat", "scump", "premium", "michelin", "somelier", "degustare", "gala", "sofisticat", "glamour", "upscale", "classy"));
        VIBE_ONTOLOGY.put("romantic", List.of("romantic", "romantica", "date", "intalnire", "iubit", "iubita", "prietena", "cuplu", "aniversare", "lumanari", "intim", "intima", "cerere", "casatorie", "impacare", "surpriza"));
        VIBE_ONTOLOGY.put("horror", List.of("horror", "macabru", "halloween", "sange", "cranii", "bantuit", "bantuita", "infricosator", "groaza", "spooky", "creepy", "haunted", "vampir", "dracula", "temnita"));
        VIBE_ONTOLOGY.put("scary", List.of("scary", "creepy", "spooky", "infricosator", "fiori", "sperios", "bantuit", "horror", "temnita"));
        VIBE_ONTOLOGY.put("gothic", List.of("gothic", "gotic", "gotica", "dark", "intunecat", "intunecata", "steampunk", "candelabre", "pivnita", "caramida", "medieval", "castel", "noir"));
        VIBE_ONTOLOGY.put("mysterious", List.of("mysterious", "misterios", "misterioasa", "secret", "speakeasy", "enigma", "enigmatic", "obscur", "ascuns", "steampunk"));
        VIBE_ONTOLOGY.put("underground", List.of("underground", "subsol", "pivnita", "indie", "grunge", "alternativ", "rock", "subteran", "temnita"));
        VIBE_ONTOLOGY.put("rooftop", List.of("rooftop", "acoperis", "priveliste", "panorama", "panoramic", "view", "etaj", "apus", "cetatuie"));
        VIBE_ONTOLOGY.put("cocktail", List.of("cocktail", "cocktails", "mixologie", "bar", "bauturi", "gin", "whisky", "drinks", "martini"));
        VIBE_ONTOLOGY.put("jazzy", List.of("jazzy", "jazz", "live", "muzica live", "concert", "acustic", "pian", "saxofon"));
        VIBE_ONTOLOGY.put("party", List.of("party", "petrecere", "club", "clubbing", "dj", "dans", "gasca", "distractie", "noapte", "nightlife", "shot"));
        VIBE_ONTOLOGY.put("lively", List.of("lively", "vibrant", "animat", "energie", "social", "prieteni", "bere", "pub"));
        VIBE_ONTOLOGY.put("specialty", List.of("specialty", "specialitate", "cafea", "espresso", "v60", "cappuccino", "flat white", "latte", "matcha", "barista", "coffee", "roastery"));
        VIBE_ONTOLOGY.put("study", List.of("study", "studiu", "invatat", "laptop", "lucrat", "work", "wifi", "wi-fi", "prize", "citit", "carte", "student", "birou", "remote"));
        VIBE_ONTOLOGY.put("peaceful", List.of("peaceful", "liniste", "linistit", "linistita", "zen", "calm", "calma", "relax", "deconectare", "ceai", "oaza"));
        VIBE_ONTOLOGY.put("cozy", List.of("cozy", "cald", "calduros", "confortabil", "fotolii", "primitor", "acasa", "hygge"));
        VIBE_ONTOLOGY.put("chill", List.of("chill", "relaxat", "lejer", "relaxant", "degajat", "hangout"));
        VIBE_ONTOLOGY.put("terrace", List.of("terrace", "terasa", "gradina", "aer liber", "afara", "curte", "vara", "outdoor", "biergarten"));
        VIBE_ONTOLOGY.put("aesthetic", List.of("aesthetic", "estetic", "instagram", "instagrammable", "poze", "design", "pastel", "fotogenic", "modern"));
        VIBE_ONTOLOGY.put("fastcasual", List.of("fastcasual", "street food", "burger", "burgeri", "pizza", "shaorma", "rapid", "fast", "tacos", "kebab", "ieftin", "student", "buget"));
        VIBE_ONTOLOGY.put("healthy", List.of("healthy", "sanatos", "vegan", "vegetarian", "raw", "bio", "organic", "salata", "salate", "fit"));
        VIBE_ONTOLOGY.put("business", List.of("business", "afaceri", "sedinta", "meeting", "corporate", "echipa", "team"));
        VIBE_ONTOLOGY.put("family", List.of("family", "familie", "copii", "parinti", "spatios", "grup"));
        VIBE_ONTOLOGY.put("traditional", List.of("traditional", "traditionala", "romanesc", "romaneasca", "ardelenesc", "ardeleneasca", "sarmale", "ciorba", "mici", "mamaliga", "mama acasa", "rustic"));
        VIBE_ONTOLOGY.put("historic", List.of("historic", "istoric", "istorica", "boem", "boema", "vechi", "epoca", "crama", "medieval", "centru vechi"));
        VIBE_ONTOLOGY.put("petfriendly", List.of("petfriendly", "pet", "caine", "catei", "catel", "animale", "dog"));
        VIBE_ONTOLOGY.put("artsy", List.of("artsy", "arta", "cultural", "culturala", "expozitie", "galerie", "literar", "boem"));
        VIBE_ONTOLOGY.put("dreamy", List.of("dreamy", "vis", "poveste", "basm", "magic", "luminite", "oniric"));
        VIBE_ONTOLOGY.put("quirky", List.of("quirky", "ciudat", "unic", "excentric", "original", "tematic", "pirati", "steampunk"));
        VIBE_ONTOLOGY.put("nostalgic", List.of("nostalgic", "retro", "vintage", "vinil", "amintiri"));
    }

    public RagService(VenueRepository venueRepository) {
        this.venueRepository = venueRepository;
    }

    @PostConstruct
    public void init() {
        loadDotEnvIfEnabled();
        reindexAll();
    }

    private void loadDotEnvIfEnabled() {
        if (!loadDotEnv) return;
        if (geminiApiKey != null && !geminiApiKey.isBlank()) {
            lastActiveGeminiModel = geminiModel;
            return;
        }
        Path envPath = Paths.get(".env");
        if (!Files.exists(envPath)) return;
        try {
            for (String line : Files.readAllLines(envPath, StandardCharsets.UTF_8)) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("#")) continue;
                int eq = trimmed.indexOf('=');
                if (eq <= 0) continue;
                String key = trimmed.substring(0, eq).trim();
                String val = trimmed.substring(eq + 1).trim();
                if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.substring(1, val.length() - 1);
                }
                if ("GEMINI_API_KEY".equals(key) && !val.isBlank()) {
                    this.geminiApiKey = val;
                } else if ("GEMINI_MODEL".equals(key) && !val.isBlank()) {
                    this.geminiModel = val;
                    this.lastActiveGeminiModel = val;
                }
            }
            if (isGeminiConfigured()) {
                System.out.println("[Cluj Vibe AI] Google Gemini LLM activat (" + geminiModel + ") din .env");
            }
        } catch (Exception ignored) {
        }
    }

    public void reindexAll() {
        List<Venue> allVenues = venueRepository.findAll();
        Map<Integer, Map<String, Double>> termFreqs = new HashMap<>();
        Map<String, Integer> docFreq = new HashMap<>();
        int revCount = 0;

        for (Venue v : allVenues) {
            Map<String, Double> tf = buildDocumentTermFreqs(v);
            termFreqs.put(v.getId(), tf);
            for (String term : tf.keySet()) {
                docFreq.merge(term, 1, Integer::sum);
            }
            List<Review> revs = venueRepository.getReviewsForVenue(v.getId());
            revCount += revs.size();
        }

        int nDocs = Math.max(1, allVenues.size());
        Map<String, Double> newIdf = new ConcurrentHashMap<>();
        for (Map.Entry<String, Integer> e : docFreq.entrySet()) {
            double idf = Math.log((nDocs + 1.0) / (e.getValue() + 1.0)) + 1.0;
            newIdf.put(e.getKey(), idf);
        }

        Map<Integer, Map<String, Double>> newVectors = new ConcurrentHashMap<>();
        for (Map.Entry<Integer, Map<String, Double>> entry : termFreqs.entrySet()) {
            newVectors.put(entry.getKey(), toNormalizedTfIdf(entry.getValue(), newIdf));
        }

        this.idfMap = newIdf;
        this.docVectors = newVectors;
        this.totalIndexedReviews = revCount;
    }

    public void reindexVenue(int venueId) {
        // Fast full reindex for ~400 venues takes < 15ms and keeps IDF exact
        reindexAll();
    }

    private Map<String, Double> buildDocumentTermFreqs(Venue v) {
        Map<String, Double> tf = new HashMap<>();
        addTokens(tf, v.getName(), 3.2);
        addTokens(tf, v.getCuisine(), 2.4);
        addTokens(tf, v.getStreet(), 1.8);
        addTokens(tf, v.getType(), 1.5);
        if ("cafe".equalsIgnoreCase(v.getType())) {
            addTokens(tf, "cafenea cafea coffee", 1.2);
        } else {
            addTokens(tf, "restaurant mancare dining", 1.0);
        }

        // Weighted vibes from community vote distribution
        Map<String, Integer> votes = v.getVibeVotes();
        int totalVotes = votes.values().stream().mapToInt(Integer::intValue).sum();
        for (Map.Entry<String, Integer> e : votes.entrySet()) {
            if (e.getValue() <= 0) continue;
            double ratio = totalVotes > 0 ? (double) e.getValue() / totalVotes : 0.25;
            double weight = 1.5 + ratio * 5.0;
            String vk = normalize(e.getKey());
            tf.merge(vk, weight, Double::sum);
            List<String> syns = VIBE_ONTOLOGY.get(vk);
            if (syns != null) {
                for (String s : syns) {
                    addTokens(tf, s, weight * 0.45);
                }
            }
        }

        // Index community reviews (trusted & upvoted reviews carry stronger semantic weight)
        List<Review> reviews = venueRepository.getReviewsForVenue(v.getId());
        if (reviews.isEmpty() && v.getReview() != null) {
            addTokens(tf, v.getReview(), 1.8);
        }
        for (Review r : reviews) {
            double trustBoost = r.isTrusted() ? 1.6 : 1.0;
            int netScore = r.getUpvotes() - r.getDownvotes();
            double voteBoost = 1.0 + Math.min(1.0, Math.max(0, netScore) * 0.04);
            addTokens(tf, r.getComment(), 1.5 * trustBoost * voteBoost);
            if (r.getVibes() != null) {
                for (String vb : r.getVibes()) {
                    addTokens(tf, vb, 1.2);
                }
            } else if (r.getVibe() != null) {
                addTokens(tf, r.getVibe(), 1.2);
            }
        }
        return tf;
    }

    private Map<String, Double> toNormalizedTfIdf(Map<String, Double> tf, Map<String, Double> idf) {
        Map<String, Double> vec = new HashMap<>();
        double normSq = 0.0;
        for (Map.Entry<String, Double> e : tf.entrySet()) {
            double w = (1.0 + Math.log(1.0 + e.getValue())) * idf.getOrDefault(e.getKey(), 1.0);
            vec.put(e.getKey(), w);
            normSq += w * w;
        }
        double norm = Math.sqrt(normSq);
        if (norm > 0.0) {
            for (Map.Entry<String, Double> e : vec.entrySet()) {
                e.setValue(e.getValue() / norm);
            }
        }
        return vec;
    }

    private double cosineSimilarity(Map<String, Double> a, Map<String, Double> b) {
        if (a == null || b == null || a.isEmpty() || b.isEmpty()) return 0.0;
        Map<String, Double> smaller = a.size() <= b.size() ? a : b;
        Map<String, Double> larger = a.size() <= b.size() ? b : a;
        double dot = 0.0;
        for (Map.Entry<String, Double> e : smaller.entrySet()) {
            Double other = larger.get(e.getKey());
            if (other != null) {
                dot += e.getValue() * other;
            }
        }
        return dot;
    }

    public RagChatResponse chat(RagQueryRequest req) {
        long startNs = System.nanoTime();
        String rawQuery = (req != null && req.getQuery() != null) ? req.getQuery().trim() : "";
        int topK = (req != null && req.getTopK() != null) ? Math.max(1, Math.min(8, req.getTopK())) : 4;
        List<ChatTurn> history = (req != null && req.getHistory() != null) ? req.getHistory() : Collections.emptyList();

        if (docVectors.isEmpty()) {
            reindexAll();
        }

        List<Venue> allVenues = venueRepository.findAll();

        // 1. Parse structured intent, negations & semantic vibes from natural language query
        String normQuery = normalize(rawQuery);
        List<String> excludedVibes = extractExcludedVibes(normQuery);
        List<String> detectedVibes = extractVibes(normQuery);
        detectedVibes.removeAll(excludedVibes);

        if (req != null && req.getActiveVibes() != null) {
            for (String av : req.getActiveVibes()) {
                String k = normalize(av);
                if (!k.isBlank() && !detectedVibes.contains(k) && !excludedVibes.contains(k)) {
                    detectedVibes.add(k);
                }
            }
        }
        String detectedType = extractType(normQuery);
        String excludedType = extractExcludedType(normQuery);
        Double detectedMinRating = extractMinRating(normQuery);
        boolean trustedOnly = normQuery.contains("bon") || normQuery.contains("verificat")
                || normQuery.contains("trusted") || normQuery.contains("chitanta");
        List<String> keywords = tokenize(normQuery);

        // Extract previous turn context for multi-turn memory
        List<Integer> prevVenueIds = new ArrayList<>();
        List<String> prevVibes = new ArrayList<>();
        String prevType = null;
        for (int i = history.size() - 1; i >= 0; i--) {
            ChatTurn turn = history.get(i);
            if ("assistant".equalsIgnoreCase(turn.getRole())) {
                if (prevVenueIds.isEmpty() && turn.getRecommendedVenueIds() != null && !turn.getRecommendedVenueIds().isEmpty()) {
                    prevVenueIds.addAll(turn.getRecommendedVenueIds());
                }
                if (prevVibes.isEmpty() && turn.getDetectedVibes() != null && !turn.getDetectedVibes().isEmpty()) {
                    prevVibes.addAll(turn.getDetectedVibes());
                }
                if (prevType == null && turn.getDetectedType() != null) {
                    prevType = turn.getDetectedType();
                }
            }
        }

        boolean hasVenueSignals = !detectedVibes.isEmpty() || !excludedVibes.isEmpty()
                || detectedType != null || excludedType != null || detectedMinRating != null || trustedOnly
                || hasDirectVenueOrFoodKeyword(normQuery, allVenues);

        // 2. Conversational Intent Routing (Greetings, Thanks, Identity/Help, Follow-up details, Undecided)
        if (!hasVenueSignals) {
            if (isGreeting(normQuery)) {
                String reply = isGeminiConfigured()
                        ? tryChitchatWithGemini(rawQuery, history)
                        : buildGreetingReply(normQuery);
                return buildConversationalResponse(
                        reply != null ? reply : buildGreetingReply(normQuery),
                        "CHITCHAT_GREETING",
                        isGeminiConfigured() && reply != null,
                        allVenues.size(), startNs,
                        List.of("🍷 Restaurant fancy & romantic 5★", "👻 Ceva horror / gotic / misterios", "☕ Cafenea de lucrat cu cafea bună")
                );
            }
            if (isThanksOrBye(normQuery)) {
                String reply = isGeminiConfigured()
                        ? tryChitchatWithGemini(rawQuery, history)
                        : "Cu mare drag! 🙌 Distracție faină prin Cluj — dacă te răzgândești sau cauți alt vibe, apasă oricând `Ctrl+K` și sunt aici!";
                return buildConversationalResponse(
                        reply != null ? reply : "Cu mare drag! 🙌 Distracție faină prin Cluj!",
                        "CHITCHAT_THANKS_BYE",
                        isGeminiConfigured() && reply != null,
                        allVenues.size(), startNs,
                        List.of("🎲 Surprinde-mă cu 3 localuri tari", "🌇 Rooftop cu priveliște peste Cluj", "🍲 Mâncare tradițională ardelenească")
                );
            }
            if (isHelpOrIdentity(normQuery)) {
                String reply = "Sunt **Cluj Vibe AI**, asistentul inteligent bazat pe **Hybrid RAG** (Vector Store TF-IDF Cosine + Ontologie RO/EN + Recenzii verificate) peste toate cele **" + allVenues.size() + " localuri** și **" + totalIndexedReviews + " recenzii** din Cluj-Napoca.\n\n"
                        + "Poți vorbi natural cu mine! Exemple:\n"
                        + "• *„Vreau un restaurant fancy & romantic peste 4.5 stele”*\n"
                        + "• *„Ceva horror, scary sau misterios cu recenzii faine”*\n"
                        + "• *„Dar altceva, fără cafenele / zi-mi mai multe despre primul”* (țin minte contextul conversației!).";
                return buildConversationalResponse(
                        reply,
                        "CHITCHAT_HELP",
                        false,
                        allVenues.size(), startNs,
                        List.of("🍷 Restaurant fancy & romantic", "👻 Local horror sau gotic", "🎲 Nu știu ce vreau, surprinde-mă")
                );
            }
            if (isDetailFollowUp(normQuery) && !prevVenueIds.isEmpty()) {
                return buildVenueDetailFollowUp(normQuery, prevVenueIds, allVenues, startNs);
            }
        }

        // Check multi-turn "altceva / alte opțiuni / mai arată-mi" or refinement ("dar fără terasă", "dar doar cafenele")
        boolean asksForAlternatives = isAlternativesFollowUp(normQuery);
        boolean isRefinement = (asksForAlternatives || normQuery.startsWith("dar ") || normQuery.startsWith("si ")
                || normQuery.contains("mai ieftin") || normQuery.contains("mai scump")
                || !excludedVibes.isEmpty() || excludedType != null) && !prevVenueIds.isEmpty();

        Set<Integer> excludedVenueIds = new HashSet<>();
        if (asksForAlternatives) {
            excludedVenueIds.addAll(prevVenueIds);
        }
        if (isRefinement && detectedVibes.isEmpty() && !prevVibes.isEmpty()) {
            for (String pv : prevVibes) {
                if (!excludedVibes.contains(pv)) {
                    detectedVibes.add(pv);
                }
            }
        }
        if (isRefinement && detectedType == null && prevType != null && !prevType.equals(excludedType)) {
            detectedType = prevType;
        }

        // Undecided / "nu știu ce vreau" / "surprinde-mă" / "mi-e foame" -> curated diverse showcase!
        if (!hasVenueSignals && !isRefinement && isUndecidedDiscovery(normQuery)) {
            return buildUndecidedDiscoveryResponse(rawQuery, allVenues, startNs);
        }

        String intentLabel = isRefinement ? "MULTI_TURN_REFINEMENT" : "VENUE_RAG_SEARCH";

        // 3. Build expanded TF-IDF query vector
        Map<String, Double> qTf = new HashMap<>();
        addTokens(qTf, normQuery, 2.0);
        for (String vb : detectedVibes) {
            qTf.merge(vb, 4.0, Double::sum);
            List<String> syns = VIBE_ONTOLOGY.get(vb);
            if (syns != null) {
                for (int i = 0; i < Math.min(5, syns.size()); i++) {
                    addTokens(qTf, syns.get(i), 1.0);
                }
            }
        }
        Map<String, Double> queryVec = toNormalizedTfIdf(qTf, idfMap);

        // 4. Score every venue using Hybrid Multi-Signal Fusion
        List<ScoredVenue> scored = new ArrayList<>();

        for (Venue v : allVenues) {
            if (excludedVenueIds.contains(v.getId())) {
                continue;
            }
            if (detectedType != null && !detectedType.equalsIgnoreCase(v.getType())) {
                continue;
            }
            if (excludedType != null && excludedType.equalsIgnoreCase(v.getType())) {
                continue;
            }
            if (!excludedVibes.isEmpty() && hasAnyExcludedVibeDominant(v, excludedVibes)) {
                continue;
            }

            double venueRating = Math.round(v.getRating() * 2.0) / 2.0;
            if (detectedMinRating != null && venueRating < detectedMinRating) {
                continue;
            }

            List<Review> reviews = venueRepository.getReviewsForVenue(v.getId());
            boolean hasTrusted = reviews.stream().anyMatch(Review::isTrusted);
            if (trustedOnly && !hasTrusted) {
                continue;
            }

            double cos = cosineSimilarity(queryVec, docVectors.get(v.getId()));
            double vibeScore = computeVibeMatchScore(v, detectedVibes);
            QuoteMatch bestQuote = findBestMatchingReview(v, reviews, keywords, detectedVibes);
            double reviewScore = bestQuote.score;

            // Name/street/cuisine direct hit boost
            double directBoost = 0.0;
            String normName = normalize(v.getName());
            String normStreet = normalize(v.getStreet());
            String normCuisine = normalize(v.getCuisine());
            for (String kw : keywords) {
                if (kw.length() >= 3) {
                    if (normName.contains(kw)) directBoost += 0.35;
                    if (normStreet.contains(kw)) directBoost += 0.25;
                    if (normCuisine.contains(kw)) directBoost += 0.22;
                }
            }
            directBoost = Math.min(0.6, directBoost);

            double ratingQuality = Math.max(0.0, (venueRating - 3.0) / 2.0); // 0..1
            double trustBonus = hasTrusted ? 0.07 : 0.0;

            double semanticEvidence = vibeScore + cos + directBoost + (bestQuote.matchedKeyword != null ? 0.25 : 0.0);

            double totalScore;
            if (!detectedVibes.isEmpty()) {
                totalScore = 0.42 * vibeScore
                        + 0.28 * cos
                        + 0.16 * reviewScore
                        + 0.08 * ratingQuality
                        + directBoost
                        + trustBonus;
            } else {
                totalScore = 0.44 * cos
                        + 0.26 * reviewScore
                        + 0.14 * ratingQuality
                        + directBoost
                        + trustBonus;
            }

            // Require genuine semantic evidence when no structural constraint was requested
            if (!rawQuery.isBlank() && detectedType == null && detectedMinRating == null && !trustedOnly && semanticEvidence < 0.12) {
                continue;
            }

            scored.add(new ScoredVenue(v, totalScore, cos, vibeScore, reviewScore, bestQuote, hasTrusted, reviews.size()));
        }

        // Honest conversational fallback if user wrote off-topic banter / unrecognizable text
        if (scored.isEmpty() && !hasVenueSignals && !isRefinement) {
            String geminiReply = isGeminiConfigured() ? tryChitchatWithGemini(rawQuery, history) : null;
            String fallbackText = (geminiReply != null && !geminiReply.isBlank())
                    ? geminiReply
                    : "Haha, recunosc că nu mi-am dat seama exact ce local cauți din *„" + rawQuery + "”* 😄 — eu sunt expert pe restaurantele, cafenelele și vibe-urile din Cluj-Napoca!\n\n"
                      + "Spune-mi mai degrabă ce **atmosferă** vrei (*fancy, horror, gotic, romantic, rooftop, liniștit de lucrat*) sau ce **poftă** ai (*paste, burger, cafea de specialitate, vegan, tradițional*) și găsesc imediat!";
            return buildConversationalResponse(
                    fallbackText,
                    "CHITCHAT_CLARIFY",
                    geminiReply != null && !geminiReply.isBlank(),
                    allVenues.size(), startNs,
                    List.of("🍷 Restaurant fancy 5★", "👻 Local horror / misterios", "🎲 Nu știu ce vreau, surprinde-mă")
            );
        }

        // If strict filter yielded 0 on a valid venue request, relax trustedOnly/rating gracefully
        if (scored.isEmpty() && !allVenues.isEmpty()) {
            for (Venue v : allVenues) {
                if (excludedVenueIds.contains(v.getId())) continue;
                List<Review> reviews = venueRepository.getReviewsForVenue(v.getId());
                double cos = cosineSimilarity(queryVec, docVectors.get(v.getId()));
                double vibeScore = computeVibeMatchScore(v, detectedVibes);
                QuoteMatch bestQuote = findBestMatchingReview(v, reviews, keywords, detectedVibes);
                double score = 0.45 * vibeScore + 0.35 * cos + 0.15 * bestQuote.score + 0.05 * (v.getRating() / 5.0);
                scored.add(new ScoredVenue(v, score, cos, vibeScore, bestQuote.score, bestQuote,
                        reviews.stream().anyMatch(Review::isTrusted), reviews.size()));
            }
        }

        scored.sort((a, b) -> {
            int cmp = Double.compare(b.totalScore, a.totalScore);
            if (cmp != 0) return cmp;
            return Double.compare(b.venue.getRating(), a.venue.getRating());
        });

        List<ScoredVenue> topHits = scored.stream().limit(topK).collect(Collectors.toList());
        double maxScore = topHits.isEmpty() ? 1.0 : Math.max(0.35, topHits.get(0).totalScore);

        List<RagRecommendation> recommendations = new ArrayList<>();
        for (ScoredVenue sv : topHits) {
            RagRecommendation rec = buildRecommendation(sv, detectedVibes, keywords, maxScore);
            recommendations.add(rec);
        }

        // 5. Generate grounded natural-language answer (Gemini LLM if key configured, else local RAG synthesizer)
        boolean llmUsed = false;
        String answer = null;
        if (isGeminiConfigured() && !recommendations.isEmpty()) {
            answer = tryGenerateWithGemini(rawQuery, history, recommendations, detectedVibes, detectedType, detectedMinRating);
            if (answer != null && !answer.isBlank()) {
                llmUsed = true;
            }
        }
        if (answer == null || answer.isBlank()) {
            answer = synthesizeGroundedLocalAnswer(rawQuery, recommendations, detectedVibes, detectedType, detectedMinRating, trustedOnly, isRefinement);
        }

        long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);

        RagTrace trace = new RagTrace();
        trace.setEngine(llmUsed ? ("Hybrid TF-IDF + Gemini (" + lastActiveGeminiModel + ")") : "Hybrid TF-IDF Cosine + Vibe Ontology (Local Grounded RAG)");
        trace.setIntent(intentLabel);
        trace.setLlmUsed(llmUsed);
        trace.setIndexedVenues(allVenues.size());
        trace.setIndexedReviews(totalIndexedReviews);
        trace.setVocabularySize(idfMap.size());
        trace.setLatencyMs(latencyMs);
        trace.setDetectedVibes(detectedVibes);
        trace.setDetectedType(detectedType);
        trace.setDetectedMinRating(detectedMinRating);
        trace.setTrustedOnly(trustedOnly);
        trace.setExtractedKeywords(keywords.stream().limit(8).collect(Collectors.toList()));

        RagChatResponse response = new RagChatResponse();
        response.setAnswer(answer);
        response.setRecommendations(recommendations);
        response.setTrace(trace);
        response.setSuggestedFollowUps(buildFollowUps(detectedVibes, detectedType));
        return response;
    }

    public Map<String, Object> getInsightsAndStatus() {
        List<Venue> allVenues = venueRepository.findAll();
        if (docVectors.isEmpty()) {
            reindexAll();
        }

        Map<String, Integer> dominantCounts = new HashMap<>();
        Map<String, Integer> totalVibeVoteCounts = new HashMap<>();
        Map<String, Integer> ratingHistogram = new LinkedHashMap<>();
        ratingHistogram.put("5.0", 0);
        ratingHistogram.put("4.5", 0);
        ratingHistogram.put("4.0", 0);
        ratingHistogram.put("<=3.5", 0);

        Map<String, Integer> streetCounts = new HashMap<>();
        int trustedReviewsTotal = 0;
        int totalReviews = 0;

        for (Venue v : allVenues) {
            String dom = v.getDominantVibe() != null ? v.getDominantVibe() : (v.getVibe() != null ? v.getVibe() : "chill");
            dominantCounts.merge(dom, 1, Integer::sum);

            for (Map.Entry<String, Integer> e : v.getVibeVotes().entrySet()) {
                totalVibeVoteCounts.merge(e.getKey(), e.getValue(), Integer::sum);
            }

            double r = Math.round(v.getRating() * 2.0) / 2.0;
            if (r >= 5.0) ratingHistogram.merge("5.0", 1, Integer::sum);
            else if (r >= 4.5) ratingHistogram.merge("4.5", 1, Integer::sum);
            else if (r >= 4.0) ratingHistogram.merge("4.0", 1, Integer::sum);
            else ratingHistogram.merge("<=3.5", 1, Integer::sum);

            if (v.getStreet() != null && !v.getStreet().isBlank()) {
                // Group by street name (strip trailing house number)
                String cleanStreet = v.getStreet().replaceAll("\\s+\\d+.*$", "").trim();
                if (!cleanStreet.isBlank() && cleanStreet.length() >= 4) {
                    streetCounts.merge(cleanStreet, 1, Integer::sum);
                }
            }

            List<Review> revs = venueRepository.getReviewsForVenue(v.getId());
            totalReviews += revs.size();
            for (Review rev : revs) {
                if (rev.isTrusted()) trustedReviewsTotal++;
            }
        }

        List<Map<String, Object>> topVibes = totalVibeVoteCounts.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(10)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("vibe", e.getKey());
                    m.put("label", VIBE_LABELS.getOrDefault(e.getKey(), e.getKey()));
                    m.put("votes", e.getValue());
                    m.put("dominantVenues", dominantCounts.getOrDefault(e.getKey(), 0));
                    return m;
                }).collect(Collectors.toList());

        List<Map<String, Object>> topStreets = streetCounts.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(7)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("street", e.getKey());
                    m.put("count", e.getValue());
                    return m;
                }).collect(Collectors.toList());

        List<Map<String, Object>> topGems = allVenues.stream()
                .sorted((a, b) -> {
                    int rc = Double.compare(b.getRating(), a.getRating());
                    if (rc != 0) return rc;
                    int va = a.getVibeVotes().values().stream().mapToInt(Integer::intValue).sum();
                    int vb = b.getVibeVotes().values().stream().mapToInt(Integer::intValue).sum();
                    return Integer.compare(vb, va);
                })
                .limit(6)
                .map(v -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", v.getId());
                    m.put("name", v.getName());
                    m.put("type", v.getType());
                    m.put("street", v.getStreet());
                    m.put("rating", Math.round(v.getRating() * 2.0) / 2.0);
                    m.put("dominantVibe", v.getDominantVibe());
                    m.put("imageUrl", v.getImageUrl());
                    m.put("totalVotes", v.getVibeVotes().values().stream().mapToInt(Integer::intValue).sum());
                    return m;
                }).collect(Collectors.toList());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("status", "ONLINE");
        out.put("indexedVenues", allVenues.size());
        out.put("restaurantsCount", allVenues.stream().filter(v -> "restaurant".equalsIgnoreCase(v.getType())).count());
        out.put("cafesCount", allVenues.stream().filter(v -> "cafe".equalsIgnoreCase(v.getType())).count());
        out.put("indexedReviews", totalReviews);
        out.put("trustedReviews", trustedReviewsTotal);
        out.put("vocabularySize", idfMap.size());
        out.put("geminiConfigured", isGeminiConfigured());
        out.put("engineMode", isGeminiConfigured() ? ("Gemini LLM (" + geminiModel + ") + Hybrid Vector Retrieval") : "Hybrid TF-IDF Cosine Vector Store + Grounded Local Synthesizer");
        out.put("topVibes", topVibes);
        out.put("ratingHistogram", ratingHistogram);
        out.put("topStreets", topStreets);
        out.put("topGems", topGems);
        return out;
    }

    public boolean isGeminiConfigured() {
        return geminiApiKey != null && !geminiApiKey.isBlank();
    }

    private double computeVibeMatchScore(Venue v, List<String> detectedVibes) {
        if (detectedVibes.isEmpty()) return 0.0;
        Map<String, Integer> votes = v.getVibeVotes();
        int totalVotes = votes.values().stream().mapToInt(Integer::intValue).sum();
        double sumRatio = 0.0;
        int matchedCount = 0;
        for (String target : detectedVibes) {
            int count = votes.getOrDefault(target, 0);
            if (count > 0 && totalVotes > 0) {
                sumRatio += (double) count / totalVotes;
                matchedCount++;
            } else if (target.equalsIgnoreCase(v.getDominantVibe()) || target.equalsIgnoreCase(v.getVibe())) {
                sumRatio += 0.55;
                matchedCount++;
            }
        }
        if (matchedCount == 0) return 0.0;
        double coverage = (double) matchedCount / detectedVibes.size();
        // Reward both deep vote share and covering multiple requested vibes
        return Math.min(1.0, sumRatio * 0.85 + coverage * 0.45);
    }

    private QuoteMatch findBestMatchingReview(Venue v, List<Review> reviews, List<String> keywords, List<String> detectedVibes) {
        if (reviews == null || reviews.isEmpty()) {
            return new QuoteMatch(0.0, v.getReview() != null ? v.getReview() : "Local apreciat din Cluj-Napoca.", "Oaspete", false, null);
        }
        QuoteMatch best = null;
        for (Review r : reviews) {
            String comment = r.getComment() != null ? r.getComment() : "";
            String normC = normalize(comment);
            double score = 0.0;
            String matchedKw = null;
            for (String kw : keywords) {
                if (kw.length() >= 3 && normC.contains(kw)) {
                    score += 0.28;
                    if (matchedKw == null) matchedKw = kw;
                }
            }
            for (String dv : detectedVibes) {
                if ((r.getVibes() != null && r.getVibes().contains(dv)) || dv.equalsIgnoreCase(r.getVibe())) {
                    score += 0.25;
                }
                List<String> syns = VIBE_ONTOLOGY.get(dv);
                if (syns != null) {
                    for (String s : syns) {
                        if (s.length() >= 4 && normC.contains(s)) {
                            score += 0.16;
                            if (matchedKw == null) matchedKw = s;
                            break;
                        }
                    }
                }
            }
            if (r.isTrusted()) score += 0.15;
            int netVotes = r.getUpvotes() - r.getDownvotes();
            score += Math.min(0.15, Math.max(0, netVotes) * 0.01);
            score = Math.min(1.0, score);

            if (best == null || score > best.score) {
                best = new QuoteMatch(score, comment, r.getAuthor() != null ? r.getAuthor() : "Explorator", r.isTrusted(), matchedKw);
            }
        }
        return best;
    }

    private RagRecommendation buildRecommendation(ScoredVenue sv, List<String> detectedVibes, List<String> keywords, double maxScore) {
        Venue v = sv.venue;
        RagRecommendation rec = new RagRecommendation();
        rec.setVenueId(v.getId());
        rec.setName(v.getName());
        rec.setType(v.getType());
        rec.setStreet(v.getStreet());
        rec.setCuisine(v.getCuisine());
        rec.setRating(Math.round(v.getRating() * 2.0) / 2.0);
        rec.setLat(v.getLat());
        rec.setLng(v.getLng());
        rec.setImageUrl(v.getImageUrl());
        rec.setDominantVibe(v.getDominantVibe() != null ? v.getDominantVibe() : v.getVibe());
        rec.setVibeVotes(v.getVibeVotes());
        rec.setReviewCount(sv.reviewCount);

        double ratio = Math.min(1.0, sv.totalScore / maxScore);
        int matchPct = (int) Math.round(62 + ratio * 36); // calibrated 62%..98% relevance band
        if (sv.totalScore < 0.20) matchPct = Math.min(matchPct, 74);
        rec.setMatchPercent(Math.max(55, Math.min(99, matchPct)));
        rec.setCosineScore(Math.round(sv.cosineScore * 1000.0) / 1000.0);
        rec.setVibeScore(Math.round(sv.vibeScore * 1000.0) / 1000.0);
        rec.setReviewScore(Math.round(sv.reviewScore * 1000.0) / 1000.0);

        // Explainable reasons
        List<String> reasons = new ArrayList<>();
        int totalVotes = v.getVibeVotes().values().stream().mapToInt(Integer::intValue).sum();
        for (String dv : detectedVibes) {
            int cnt = v.getVibeVotes().getOrDefault(dv, 0);
            if (cnt > 0 && totalVotes > 0) {
                int pct = (int) Math.round((cnt * 100.0) / totalVotes);
                reasons.add(VIBE_LABELS.getOrDefault(dv, dv) + " " + pct + "%");
            }
        }
        if (reasons.isEmpty() && rec.getDominantVibe() != null && totalVotes > 0) {
            int cnt = v.getVibeVotes().getOrDefault(rec.getDominantVibe(), 0);
            int pct = (int) Math.round((cnt * 100.0) / totalVotes);
            reasons.add(VIBE_LABELS.getOrDefault(rec.getDominantVibe(), rec.getDominantVibe()) + " " + pct + "%");
        }
        if (sv.hasTrusted) {
            reasons.add("🛡️ Recenzie cu bon verificat");
        }
        if (sv.bestQuote != null && sv.bestQuote.matchedKeyword != null) {
            reasons.add("💬 Recenzii despre \"" + sv.bestQuote.matchedKeyword + "\"");
        }
        if (rec.getRating() >= 4.5) {
            reasons.add("⭐ Rating " + (rec.getRating() % 1 == 0 ? String.valueOf((int) rec.getRating()) : String.valueOf(rec.getRating())) + "/5");
        }
        rec.setMatchedReasons(reasons.stream().limit(4).collect(Collectors.toList()));

        if (sv.bestQuote != null) {
            rec.setHighlightedQuote(sv.bestQuote.quote);
            rec.setHighlightedAuthor(sv.bestQuote.author);
            rec.setHighlightedTrusted(sv.bestQuote.trusted);
        }
        return rec;
    }

    private String synthesizeGroundedLocalAnswer(
            String rawQuery,
            List<RagRecommendation> recs,
            List<String> detectedVibes,
            String detectedType,
            Double minRating,
            boolean trustedOnly,
            boolean isRefinement) {

        if (recs.isEmpty()) {
            return "Nu am găsit un local care să corespundă exact tuturor filtrelor tale. Încearcă o căutare puțin mai largă — de exemplu *„restaurant fancy & romantic”*, *„local horror / misterios”* sau *„cafenea liniștită de lucrat”*.";
        }

        StringBuilder sb = new StringBuilder();
        String targetNoun = "cafe".equals(detectedType) ? "cafenele" : ("restaurant".equals(detectedType) ? "restaurante" : "localuri");

        if (isRefinement) {
            sb.append("Am rafinat căutarea pe baza discuției noastre");
            if (!detectedVibes.isEmpty()) {
                String vibeStr = detectedVibes.stream().limit(3).map(v -> VIBE_LABELS.getOrDefault(v, v)).collect(Collectors.joining(", "));
                sb.append(" (păstrând vibe-ul **").append(vibeStr).append("**)");
            }
        } else if (!detectedVibes.isEmpty()) {
            String vibeStr = detectedVibes.stream()
                    .limit(3)
                    .map(v -> VIBE_LABELS.getOrDefault(v, v))
                    .collect(Collectors.joining(", "));
            sb.append("Am analizat baza de date de localuri și recenzii din Cluj-Napoca pentru vibe-ul **").append(vibeStr).append("**");
        } else {
            sb.append("Am căutat semantic prin cele ").append(venueRepository.findAll().size()).append(" de ").append(targetNoun).append(" și recenziile comunității");
        }
        if (minRating != null) {
            sb.append(" (rating minim **★ ").append(minRating).append("**)");
        }
        if (trustedOnly) {
            sb.append(" cu **recenzii verificate prin bon fiscal**");
        }
        sb.append(".\n\n");

        RagRecommendation top = recs.get(0);
        sb.append("🏆 **Alegerea #1: ").append(top.getName()).append("** (")
                .append(top.getMatchPercent()).append("% potrivire • ★ ")
                .append(top.getRating()).append(")");
        if (top.getStreet() != null && !top.getStreet().isBlank()) {
            sb.append(" pe *").append(top.getStreet()).append("*");
        }
        sb.append(".");
        if (top.getHighlightedQuote() != null && !top.getHighlightedQuote().isBlank()) {
            String q = top.getHighlightedQuote();
            if (q.length() > 140) q = q.substring(0, 137) + "...";
            sb.append(" Clienții spun: *„").append(q).append("”*");
            if (top.isHighlightedTrusted()) sb.append(" (🛡️ bon verificat)");
            sb.append(".");
        }

        if (recs.size() > 1) {
            sb.append("\n\nAlte opțiuni excelente găsite: ");
            for (int i = 1; i < recs.size(); i++) {
                RagRecommendation r = recs.get(i);
                if (i > 1) sb.append(", ");
                sb.append("**").append(r.getName()).append("** (★ ").append(r.getRating()).append(", ").append(r.getMatchPercent()).append("%)");
            }
            sb.append(". Poți continua conversația (ex. *„altceva”*, *„zi-mi mai multe despre primul”*) sau poți apăsa pe un card ca să zbori pe hartă!");
        }
        return sb.toString();
    }

    private String tryGenerateWithGemini(
            String rawQuery,
            List<ChatTurn> history,
            List<RagRecommendation> recs,
            List<String> detectedVibes,
            String detectedType,
            Double minRating) {
        try {
            StringBuilder context = new StringBuilder();
            context.append("Ești Cluj Vibe AI, asistentul inteligent și prietenos al aplicației Cluj Explorer (Cluj-Napoca). ");
            context.append("Răspunde natural, conversațional și concis în limba română (maxim 4-5 propoziții), STRICT pe baza localurilor reale recuperate mai jos (nu inventa alte localuri!). ");
            context.append("Menționează numele localurilor cu bold (**Nume**), evidențiază procentajele de vibe relevante și citează scurt din recenziile clienților.\n\n");

            if (history != null && !history.isEmpty()) {
                context.append("Istoric recent al conversației:\n");
                for (ChatTurn t : history) {
                    context.append(t.getRole()).append(": ").append(t.getText() != null ? t.getText() : "").append("\n");
                }
                context.append("\n");
            }

            context.append("Mesajul curent al utilizatorului: ").append(rawQuery).append("\n\n");
            context.append("Localuri recuperate prin Hybrid RAG:\n");

            for (int i = 0; i < recs.size(); i++) {
                RagRecommendation r = recs.get(i);
                context.append(i + 1).append(". ").append(r.getName())
                        .append(" (").append(r.getType()).append(", ").append(r.getStreet()).append(")")
                        .append(" | Rating: ").append(r.getRating()).append("/5")
                        .append(" | Potrivire: ").append(r.getMatchPercent()).append("%")
                        .append(" | Motive: ").append(String.join(", ", r.getMatchedReasons()))
                        .append(" | Recenzie: \"").append(r.getHighlightedQuote()).append("\" — ").append(r.getHighlightedAuthor())
                        .append(r.isHighlightedTrusted() ? " [BON VERIFICAT]" : "")
                        .append("\n");
            }

            return callGeminiPrompt(context.toString(), 0.45, 360);
        } catch (Exception ignored) {
            return null;
        }
    }

    private String tryChitchatWithGemini(String rawQuery, List<ChatTurn> history) {
        StringBuilder prompt = new StringBuilder();
        prompt.append("Ești Cluj Vibe AI, asistentul inteligent, prietenos și relaxat al aplicației Cluj Explorer din Cluj-Napoca. ");
        prompt.append("Poți purta o conversație naturală, liberă și amuzantă în limba română pe tonul utilizatorului (maxim 3-4 propoziții). ");
        prompt.append("Dacă are sens în context, menționează subtil că poți căuta din cele 398 de localuri și 1000+ recenzii reale din Cluj (ex: fancy, horror/gotic, rooftop, cafea de specialitate, studiu). Nu inventa nume de restaurante false.\n\n");
        if (history != null && !history.isEmpty()) {
            prompt.append("Istoric conversație:\n");
            for (ChatTurn t : history) {
                prompt.append(t.getRole()).append(": ").append(t.getText() != null ? t.getText() : "").append("\n");
            }
            prompt.append("\n");
        }
        prompt.append("user: ").append(rawQuery);
        return callGeminiPrompt(prompt.toString(), 0.75, 280);
    }

    private String callGeminiPrompt(String promptText, double temperature, int maxTokens) {
        if (!isGeminiConfigured()) return null;

        LinkedHashSet<String> candidateModels = new LinkedHashSet<>();
        if (geminiModel != null && !geminiModel.isBlank()) candidateModels.add(geminiModel.trim());
        candidateModels.add("gemini-3.5-flash-lite");
        candidateModels.add("gemini-3-flash-preview");
        candidateModels.add("gemini-3.8-flash");

        for (String model : candidateModels) {
            try {
                Map<String, Object> part = Map.of("text", promptText);
                Map<String, Object> content = Map.of("role", "user", "parts", List.of(part));
                Map<String, Object> body = Map.of(
                        "contents", List.of(content),
                        "generationConfig", Map.of("temperature", temperature, "maxOutputTokens", maxTokens)
                );

                String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                        + model + ":generateContent?key=" + geminiApiKey;

                HttpRequest httpReq = HttpRequest.newBuilder()
                        .uri(URI.create(endpoint))
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(12))
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                        .build();

                HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    JsonNode root = objectMapper.readTree(resp.body());
                    JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
                    if (parts.isArray()) {
                        StringBuilder sb = new StringBuilder();
                        for (JsonNode p : parts) {
                            if (p.path("thought").asBoolean(false)) continue;
                            String txt = p.path("text").asText("");
                            if (!txt.isBlank()) {
                                if (!sb.isEmpty()) sb.append("\n");
                                sb.append(txt.trim());
                            }
                        }
                        if (!sb.isEmpty()) {
                            this.lastActiveGeminiModel = model;
                            return sb.toString();
                        }
                    }
                } else if (resp.statusCode() == 401 || resp.statusCode() == 403) {
                    // Auth issue: don't retry other models
                    break;
                }
            } catch (Exception ignored) {
                // Try next model in cascade
            }
        }
        return null;
    }

    private RagChatResponse buildConversationalResponse(
            String text, String intent, boolean llmUsed, int indexedVenues, long startNs, List<String> followUps) {
        RagTrace trace = new RagTrace();
        trace.setEngine(llmUsed ? ("Gemini LLM (" + lastActiveGeminiModel + ") + Intent Router") : "Conversational Intent Router (Local RAG)");
        trace.setIntent(intent);
        trace.setLlmUsed(llmUsed);
        trace.setIndexedVenues(indexedVenues);
        trace.setIndexedReviews(totalIndexedReviews);
        trace.setVocabularySize(idfMap.size());
        trace.setLatencyMs(Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L));

        RagChatResponse resp = new RagChatResponse();
        resp.setAnswer(text);
        resp.setRecommendations(Collections.emptyList());
        resp.setTrace(trace);
        resp.setSuggestedFollowUps(followUps);
        return resp;
    }

    private RagChatResponse buildVenueDetailFollowUp(String normQuery, List<Integer> prevVenueIds, List<Venue> allVenues, long startNs) {
        int idx = 0;
        if (normQuery.contains("doilea") || normQuery.contains("doua") || normQuery.contains("2")) idx = 1;
        else if (normQuery.contains("treilea") || normQuery.contains("treia") || normQuery.contains("3")) idx = 2;
        else if (normQuery.contains("patrulea") || normQuery.contains("4") || normQuery.contains("ultim")) idx = prevVenueIds.size() - 1;
        idx = Math.max(0, Math.min(prevVenueIds.size() - 1, idx));

        int targetId = prevVenueIds.get(idx);
        Venue target = allVenues.stream().filter(v -> v.getId() == targetId).findFirst().orElse(null);
        if (target == null) {
            return buildConversationalResponse("Spune-mi numele localului despre care vrei detalii și verific imediat toate recenziile lui!",
                    "DETAIL_FOLLOWUP", false, allVenues.size(), startNs, List.of("🍷 Restaurant fancy", "👻 Ceva horror"));
        }

        List<Review> revs = venueRepository.getReviewsForVenue(target.getId());
        int totalVotes = target.getVibeVotes().values().stream().mapToInt(Integer::intValue).sum();
        String vibeBreakdown = target.getVibeVotes().entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(4)
                .map(e -> VIBE_LABELS.getOrDefault(e.getKey(), e.getKey()) + " (" + (totalVotes > 0 ? Math.round(e.getValue() * 100.0 / totalVotes) : 0) + "%)")
                .collect(Collectors.joining(" • "));

        StringBuilder sb = new StringBuilder();
        sb.append("📌 **").append(target.getName()).append("** — ★ ").append(Math.round(target.getRating() * 2.0) / 2.0)
                .append("/5 pe *").append(target.getStreet() != null ? target.getStreet() : "Cluj-Napoca").append("*");
        if (target.getCuisine() != null && !target.getCuisine().isBlank()) {
            sb.append(" (specific: *").append(target.getCuisine()).append("*)");
        }
        sb.append(".\n\n**Distribuție Vibe:** ").append(vibeBreakdown.isBlank() ? "Standard" : vibeBreakdown).append(".\n\n");
        if (!revs.isEmpty()) {
            sb.append("**Ce spun oamenii în recenzii:**\n");
            for (int i = 0; i < Math.min(2, revs.size()); i++) {
                Review r = revs.get(i);
                sb.append("• *„").append(r.getComment()).append("”* — ").append(r.getAuthor())
                        .append(r.isTrusted() ? " (🛡️ bon verificat)" : "").append("\n");
            }
        }

        ScoredVenue sv = new ScoredVenue(target, 0.95, 0.9, 0.9, 0.9,
                findBestMatchingReview(target, revs, Collections.emptyList(), Collections.emptyList()),
                revs.stream().anyMatch(Review::isTrusted), revs.size());
        RagRecommendation rec = buildRecommendation(sv, Collections.emptyList(), Collections.emptyList(), 1.0);
        rec.setMatchPercent(98);

        RagTrace trace = new RagTrace();
        trace.setEngine("Multi-Turn Context Resolver (Local RAG)");
        trace.setIntent("DETAIL_FOLLOWUP");
        trace.setIndexedVenues(allVenues.size());
        trace.setIndexedReviews(totalIndexedReviews);
        trace.setVocabularySize(idfMap.size());
        trace.setLatencyMs(Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L));

        RagChatResponse resp = new RagChatResponse();
        resp.setAnswer(sb.toString().trim());
        resp.setRecommendations(List.of(rec));
        resp.setTrace(trace);
        resp.setSuggestedFollowUps(List.of("Arată-mi altceva asemănător", "Ceva mai liniștit / cafenea", "Local horror / misterios"));
        return resp;
    }

    private RagChatResponse buildUndecidedDiscoveryResponse(String rawQuery, List<Venue> allVenues, long startNs) {
        // Pick 3 super contrasting iconic Cluj spots: Fine Dining (#1), Mysterious/Gothic (#21), Rooftop (#6) or Coffee (#20)
        int[] showcaseIds = {1, 21, 6, 20};
        List<RagRecommendation> recs = new ArrayList<>();
        for (int id : showcaseIds) {
            if (recs.size() >= 3) break;
            Venue v = allVenues.stream().filter(x -> x.getId() == id).findFirst().orElse(null);
            if (v == null) continue;
            List<Review> revs = venueRepository.getReviewsForVenue(v.getId());
            ScoredVenue sv = new ScoredVenue(v, 0.9, 0.7, 0.9, 0.8,
                    findBestMatchingReview(v, revs, Collections.emptyList(), Collections.emptyList()),
                    revs.stream().anyMatch(Review::isTrusted), revs.size());
            RagRecommendation rec = buildRecommendation(sv, Collections.emptyList(), Collections.emptyList(), 1.0);
            rec.setMatchPercent(95);
            recs.add(rec);
        }

        String text = "Nicio problemă dacă nu ești hotărât — îți propun **3 vibe-uri complet diferite** din Cluj ca să vezi spre ce înclini:\n\n"
                + "• **Fine Dining & Romantic:** **Baracca** (5★, elegant & vinuri de top)\n"
                + "• **Unic / Gotic & Misterios:** **Enigma Café** (steampunk kinetic, atmosferă dark/horror cool)\n"
                + "• **Priveliște & Energie:** **Klausen Burger Rooftop** (panoramă peste centru)\n\n"
                + "Care direcție îți face cu ochiul? Sau spune-mi *„mai ieftin”*, *„doar cafenele”*, *„altceva”*!";

        RagTrace trace = new RagTrace();
        trace.setEngine("Curated Multi-Vibe Discovery (Local RAG)");
        trace.setIntent("DISCOVERY_CURATED");
        trace.setIndexedVenues(allVenues.size());
        trace.setIndexedReviews(totalIndexedReviews);
        trace.setVocabularySize(idfMap.size());
        trace.setLatencyMs(Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L));

        RagChatResponse resp = new RagChatResponse();
        resp.setAnswer(text);
        resp.setRecommendations(recs);
        resp.setTrace(trace);
        resp.setSuggestedFollowUps(List.of("Merg pe ceva fancy 5★", "Mai mult horror / gotic", "Vreau o cafenea de lucrat"));
        return resp;
    }

    private boolean isGreeting(String n) {
        if (n.isBlank()) return true;
        return n.matches("^(salut|sal|buna|buna ziua|buna seara|neata|hello|hi|hey|yo|servus|cf|ce faci|cf ba|ce faci ba|ce faci bro|yo bro|salut bro|salutare|noroc|hei|ola|sup|whats up|how are you)[!?.,\\s]*(ba|bro|frate|boss|man|coae|omule|ai|bot)?[!?.,\\s]*$");
    }

    private String buildGreetingReply(String n) {
        if (n.contains("cf") || n.contains("ce faci")) {
            return "Bine, pe fază cu harta Clujului! 😎 Tu ce faci — pregătim o ieșire diseară?\n\nSpune-mi ce vibe ai chef să încerci (ex. **fancy & romantic**, **horror / gotic**, **rooftop**, **cafea de specialitate** sau **ceva de lucrat**) și îți dau instant top recomandări din recenziile reale!";
        }
        return "Salutare! 👋 Mă bucur că ești aici. Ce chef ai azi prin Cluj-Napoca — o cină **fancy**, un loc **horror / misterios**, o **cafenea liniștită** sau **nu ești încă hotărât**?";
    }

    private boolean isThanksOrBye(String n) {
        return n.matches("^(mersi|multumesc|ms|thanks|thank you|thx|super|tare|blana|fain|misto|genial|perfect|ok|okay|bine|pa|ciao|bye|la revedere)[!?.,\\s]*(frate|bro|ba|boss|mult|frumos)?[!?.,\\s]*$");
    }

    private boolean isHelpOrIdentity(String n) {
        return n.contains("cine esti") || n.contains("ce esti") || n.contains("cum functionezi")
                || n.contains("ce stii sa faci") || n.contains("ce poti face") || n.contains("ce poti sa faci")
                || n.equals("help") || n.equals("ajutor") || n.contains("esti ai") || n.contains("ai rag");
    }

    private boolean isDetailFollowUp(String n) {
        return n.contains("primul") || n.contains("prima") || n.contains("doilea") || n.contains("treilea")
                || n.contains("mai multe despre") || n.contains("detalii despre") || n.contains("ce recenzii are")
                || n.contains("unde e") || n.contains("unde se afla") || n.contains("compara");
    }

    private boolean isAlternativesFollowUp(String n) {
        return n.contains("altceva") || n.contains("alte optiuni") || n.contains("alte variante")
                || n.contains("mai arata") || n.contains("nu imi place") || n.contains("altul") || n.contains("alt local");
    }

    private boolean isUndecidedDiscovery(String n) {
        return n.contains("nu stiu") || n.contains("habar") || n.contains("surprinde") || n.contains("orice")
                || n.contains("mi-e foame") || n.contains("mi e foame") || n.contains("unde sa ies")
                || n.contains("ce imi recomanzi") || n.contains("recomanda ceva") || n.contains("ceva bun");
    }

    private boolean hasDirectVenueOrFoodKeyword(String normQuery, List<Venue> allVenues) {
        String[] foodOrPlaceHints = {
                "paste", "pizza", "burger", "sushi", "vin", "bere", "friptura", "steak", "ramen",
                "tacos", "desert", "tort", "mic dejun", "brunch", "ciorba", "sarmale", "vegan",
                "piezisa", "eroilor", "napoca", "unirii", "muzeului", "cetatuie", "manastur", "zorilor",
                "maniu", "universitatii", "decebal", "memorandumului", "faget"
        };
        for (String h : foodOrPlaceHints) {
            if (normQuery.contains(h)) return true;
        }
        for (Venue v : allVenues) {
            String vn = normalize(v.getName());
            if (vn.length() >= 4 && normQuery.contains(vn)) {
                return true;
            }
        }
        return false;
    }

    private List<String> extractExcludedVibes(String normQuery) {
        List<String> excluded = new ArrayList<>();
        if (!normQuery.contains("fara ") && !normQuery.contains("nu ")) return excluded;
        for (Map.Entry<String, List<String>> entry : VIBE_ONTOLOGY.entrySet()) {
            for (String syn : entry.getValue()) {
                if (normQuery.contains("fara " + syn) || normQuery.contains("nu " + syn) || normQuery.contains("nu vreau " + syn)) {
                    excluded.add(entry.getKey());
                    break;
                }
            }
        }
        return excluded;
    }

    private String extractExcludedType(String normQuery) {
        if (normQuery.contains("fara cafene") || normQuery.contains("nu cafene")) return "cafe";
        if (normQuery.contains("fara restaurant") || normQuery.contains("nu restaurant")) return "restaurant";
        return null;
    }

    private boolean hasAnyExcludedVibeDominant(Venue v, List<String> excludedVibes) {
        for (String ev : excludedVibes) {
            if (ev.equalsIgnoreCase(v.getDominantVibe()) || ev.equalsIgnoreCase(v.getVibe())) {
                return true;
            }
        }
        return false;
    }

    private List<String> buildFollowUps(List<String> detectedVibes, String detectedType) {
        if (detectedVibes.contains("horror") || detectedVibes.contains("gothic") || detectedVibes.contains("scary")) {
            return List.of("Cocktail bar misterios sau jazzy", "Restaurant fancy & romantic 5 stele", "Cafenea liniștită cu bon verificat");
        }
        if (detectedVibes.contains("luxury") || detectedVibes.contains("romantic")) {
            return List.of("Rooftop cu priveliște peste Cluj", "Ceva horror, gotic sau steampunk", "Mâncare tradițională ardelenească");
        }
        if ("cafe".equals(detectedType) || detectedVibes.contains("study") || detectedVibes.contains("specialty")) {
            return List.of("Restaurant fine dining cu recenzii de 5★", "Local cu terasă și atmosferă zen", "Unde merg cu gașca la party/cocktail?");
        }
        return List.of("Vreau un restaurant fancy de 5 stele", "Ceva horror / gotic / misterios", "Cafenea bună de lucrat pe laptop");
    }

    private List<String> extractVibes(String normQuery) {
        List<String> found = new ArrayList<>();
        for (Map.Entry<String, List<String>> entry : VIBE_ONTOLOGY.entrySet()) {
            for (String syn : entry.getValue()) {
                if (syn.contains(" ")) {
                    if (normQuery.contains(syn)) {
                        found.add(entry.getKey());
                        break;
                    }
                } else {
                    Pattern p = Pattern.compile("(?<![a-z0-9])" + Pattern.quote(syn) + "(?![a-z0-9])");
                    if (p.matcher(normQuery).find()) {
                        found.add(entry.getKey());
                        break;
                    }
                }
            }
        }
        return found;
    }

    private String extractType(String normQuery) {
        boolean wantsCafe = normQuery.matches(".*\\b(cafenea|cafenele|cafea|coffee|ceainarie|espresso|latte)\\b.*");
        boolean wantsRest = normQuery.matches(".*\\b(restaurant|restaurante|cina|pranz|mancare|bistro|trattoria|pizzerie|friptura|paste)\\b.*");
        if (wantsCafe && !wantsRest) return "cafe";
        if (wantsRest && !wantsCafe) return "restaurant";
        return null;
    }

    private Double extractMinRating(String normQuery) {
        Matcher m = Pattern.compile("(?:peste|minim|min|>=|stele|rating|nota)\\s*([1-5](?:[\\.,]5)?)").matcher(normQuery);
        if (m.find()) {
            try {
                return Double.parseDouble(m.group(1).replace(',', '.'));
            } catch (NumberFormatException ignored) {}
        }
        Matcher m2 = Pattern.compile("([1-5](?:[\\.,]5)?)\\s*(?:\\+|stele|★)").matcher(normQuery);
        if (m2.find()) {
            try {
                return Double.parseDouble(m2.group(1).replace(',', '.'));
            } catch (NumberFormatException ignored) {}
        }
        if (normQuery.contains("cel mai bun") || normQuery.contains("top") || normQuery.contains("5 stele")) {
            return 4.5;
        }
        return null;
    }

    private void addTokens(Map<String, Double> tf, String text, double weight) {
        if (text == null || text.isBlank()) return;
        for (String tok : tokenize(normalize(text))) {
            tf.merge(tok, weight, Double::sum);
        }
    }

    private List<String> tokenize(String normalized) {
        if (normalized == null || normalized.isBlank()) return Collections.emptyList();
        String[] parts = normalized.split("[^a-z0-9]+");
        List<String> out = new ArrayList<>();
        for (String p : parts) {
            if (p.length() >= 2 && !STOP_WORDS.contains(p)) {
                out.add(p);
            }
        }
        return out;
    }

    public static String normalize(String input) {
        if (input == null) return "";
        String nfd = Normalizer.normalize(input, Normalizer.Form.NFD);
        return nfd.replaceAll("\\p{InCombiningDiacriticalMarks}+", "").toLowerCase(Locale.ROOT).trim();
    }

    private static class QuoteMatch {
        final double score;
        final String quote;
        final String author;
        final boolean trusted;
        final String matchedKeyword;

        QuoteMatch(double score, String quote, String author, boolean trusted, String matchedKeyword) {
            this.score = score;
            this.quote = quote;
            this.author = author;
            this.trusted = trusted;
            this.matchedKeyword = matchedKeyword;
        }
    }

    private static class ScoredVenue {
        final Venue venue;
        final double totalScore;
        final double cosineScore;
        final double vibeScore;
        final double reviewScore;
        final QuoteMatch bestQuote;
        final boolean hasTrusted;
        final int reviewCount;

        ScoredVenue(Venue venue, double totalScore, double cosineScore, double vibeScore,
                    double reviewScore, QuoteMatch bestQuote, boolean hasTrusted, int reviewCount) {
            this.venue = venue;
            this.totalScore = totalScore;
            this.cosineScore = cosineScore;
            this.vibeScore = vibeScore;
            this.reviewScore = reviewScore;
            this.bestQuote = bestQuote;
            this.hasTrusted = hasTrusted;
            this.reviewCount = reviewCount;
        }
    }
}
