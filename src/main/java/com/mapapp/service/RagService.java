package com.mapapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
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
    private final WeatherService weatherService;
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

    /** Thread-safe on-demand TL;DR cache — invalidated when reviews / vibe votes change. */
    private final ConcurrentHashMap<String, VenueTldrDto> venueTldrCache = new ConcurrentHashMap<>();

    private static final Set<String> CONTEXT_INDOOR_TAGS = Set.of(
            "cozy", "warm", "quiet", "study", "jazz", "jazzy", "fireplace", "intimate",
            "peaceful", "romantic", "specialty", "business", "chill", "historic"
    );
    private static final Set<String> CONTEXT_OUTDOOR_TAGS = Set.of(
            "terrace", "rooftop", "outdoor", "garden", "patio", "lively"
    );
    private static final Set<String> CONTEXT_MORNING_TAGS = Set.of(
            "specialty", "breakfast", "brunch", "bakery", "peaceful", "study", "healthy"
    );
    private static final Set<String> CONTEXT_LATE_NIGHT_TAGS = Set.of(
            "cocktail", "pub", "party", "latenight", "late", "craft", "beer", "lively",
            "underground", "jazzy"
    );

    private static final Set<String> STOP_WORDS = new HashSet<>(Arrays.asList(
            "si", "sau", "dar", "pentru", "care", "este", "sunt", "fost", "din", "prin", "langa",
            "unde", "cand", "cum", "vreau", "caut", "recomanda", "recomand", "gaseste", "gasesc",
            "poti", "ajuta", "ceva", "un", "una", "unui", "unei", "niste", "loc", "local",
            "cluj", "napoca", "cu", "de", "la", "pe", "in", "o", "a", "al", "ale", "ai", "mi", "ne",
            "sa", "se", "nu", "da", "mai", "foarte", "mult", "buna", "bun", "bune", "frumos",
            "imi", "mie", "dai", "stii", "esti", "face", "faci", "spune", "zi", "zici", "vrei",
            "te", "ma", "ti", "il", "ii", "le", "va", "el", "ea", "ei", "ele", "noi", "voi",
            "ce", "cine", "cat", "cata", "cati", "cate", "despre", "acolo", "aici", "acum", "azi", "maine",
            "the", "and", "for", "with", "that", "this", "from", "have", "want", "find", "place",
            "near", "some", "good", "best", "nice", "looking", "recommend", "me", "please", "you", "know"
    ));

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

    public RagService(VenueRepository venueRepository, WeatherService weatherService) {
        this.venueRepository = venueRepository;
        this.weatherService = weatherService;
    }

    public void invalidateVenueTldr(int venueId) {
        venueTldrCache.remove(String.valueOf(venueId));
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
        boolean useContext = req == null || req.isUseContextEnabled();
        WeatherService.ContextSnapshot context = useContext ? weatherService.getContextSnapshot() : null;

        if (docVectors.isEmpty()) {
            reindexAll();
        }

        List<Venue> allVenues = venueRepository.findAll();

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

        // 0. True Agentic RAG Mode: when Gemini API key is active, let Gemini act as the primary LLM brain
        //    with native Function Calling into our Hybrid TF-IDF Vector Store (search_cluj_venues / get_venue_details).
        //    General questions, coding (OpenGL/CUDA), people, chitchat are answered directly & naturally with 0 bogus cards!
        if (isGeminiConfigured() && !rawQuery.isBlank()) {
            RagChatResponse agenticResponse = tryAgenticChatWithGemini(
                    rawQuery, topK, req != null ? req.getActiveVibes() : null,
                    history, allVenues, prevVenueIds, prevVibes, prevType, startNs, context, useContext);
            if (agenticResponse != null) {
                return agenticResponse;
            }
        }

        // 1. Offline / Local Deterministic Hybrid RAG Fallback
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
        boolean trustedOnly = asksTrustedOnly(normQuery);
        List<String> keywords = tokenize(normQuery);

        boolean hasVenueSignals = !detectedVibes.isEmpty() || !excludedVibes.isEmpty()
                || detectedType != null || excludedType != null || detectedMinRating != null || trustedOnly
                || hasDirectVenueOrFoodKeyword(normQuery, allVenues);

        // 2. Conversational Intent Routing (Greetings, Thanks, Identity/Help, Follow-up details, Undecided)
        if (!hasVenueSignals) {
            if (isGreeting(normQuery)) {
                return buildConversationalResponse(
                        buildGreetingReply(normQuery),
                        "CHITCHAT_GREETING",
                        false,
                        allVenues.size(), startNs,
                        List.of("🍷 Restaurant fancy & romantic 5★", "👻 Ceva horror / gotic / misterios", "☕ Cafenea de lucrat cu cafea bună")
                );
            }
            if (isThanksOrBye(normQuery)) {
                return buildConversationalResponse(
                        "Cu mare drag! 🙌 Distracție faină prin Cluj — dacă te răzgândești sau cauți alt vibe, apasă oricând `Ctrl+K` și sunt aici!",
                        "CHITCHAT_THANKS_BYE",
                        false,
                        allVenues.size(), startNs,
                        List.of("🎲 Surprinde-mă cu 3 localuri tari", "🌇 Rooftop cu priveliște peste Cluj", "🍲 Mâncare tradițională ardelenească")
                );
            }
            if (isHelpOrIdentity(normQuery)) {
                String reply = "Sunt **Cluj Vibe AI**, asistentul inteligent bazat pe **Agentic Hybrid RAG** (Google Gemini + Vector Store TF-IDF Cosine + Ontologie RO/EN + Recenzii verificate) peste toate cele **" + allVenues.size() + " localuri** și **" + totalIndexedReviews + " recenzii** din Cluj-Napoca.\n\n"
                        + "Poți vorbi natural cu mine despre orice, sau îmi poți cere localuri din Cluj:\n"
                        + "• *„Vreau un restaurant fancy & romantic peste 4.5 stele”*\n"
                        + "• *„Ceva horror, scary sau misterios cu recenzii faine”*\n"
                        + "• *„Dar altceva, fără cafenele / zi-mi mai multe despre primul”*";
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
            if (isPersonOrOffTopicQuestion(normQuery)) {
                return buildConversationalResponse(
                        "Nu am o potrivire de local în Cluj pentru *„" + rawQuery + "”* — în modul offline sunt specializat doar pe restaurantele, cafenelele și vibe-urile din Cluj-Napoca. Spune-mi ce atmosferă sau mâncare cauți!",
                        "CHITCHAT_CLARIFY",
                        false,
                        allVenues.size(), startNs,
                        List.of("🍷 Restaurant fancy 5★", "👻 Local horror / misterios", "🎲 Nu știu ce vreau, surprinde-mă")
                );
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

        List<RagRecommendation> recommendations = retrieveVenues(
                allVenues, rawQuery, normQuery, keywords,
                detectedVibes, excludedVibes, detectedType, excludedType,
                detectedMinRating, trustedOnly, excludedVenueIds, topK,
                hasVenueSignals || isRefinement, context
        );

        // Honest conversational fallback if user wrote off-topic banter / unrecognizable text
        if (recommendations.isEmpty() && !hasVenueSignals && !isRefinement) {
            String fallbackText = "Haha, recunosc că nu mi-am dat seama exact ce local cauți din *„" + rawQuery + "”* 😄 — eu sunt expert pe restaurantele, cafenelele și vibe-urile din Cluj-Napoca!\n\n"
                    + "Spune-mi mai degrabă ce **atmosferă** vrei (*fancy, horror, gotic, romantic, rooftop, liniștit de lucrat*) sau ce **poftă** ai (*paste, burger, cafea de specialitate, vegan, tradițional*) și găsesc imediat!";
            return buildConversationalResponse(
                    fallbackText,
                    "CHITCHAT_CLARIFY",
                    false,
                    allVenues.size(), startNs,
                    List.of("🍷 Restaurant fancy 5★", "👻 Local horror / misterios", "🎲 Nu știu ce vreau, surprinde-mă")
            );
        }

        String answer = synthesizeGroundedLocalAnswer(rawQuery, recommendations, detectedVibes, detectedType, detectedMinRating, trustedOnly, isRefinement, context);

        long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);

        RagTrace trace = new RagTrace();
        trace.setEngine("Hybrid TF-IDF Cosine + Vibe Ontology (Local Grounded RAG)"
                + (context != null ? " + Context Re-rank" : ""));
        trace.setIntent(intentLabel);
        trace.setLlmUsed(false);
        trace.setIndexedVenues(allVenues.size());
        trace.setIndexedReviews(totalIndexedReviews);
        trace.setVocabularySize(idfMap.size());
        trace.setLatencyMs(latencyMs);
        trace.setDetectedVibes(detectedVibes);
        trace.setDetectedType(detectedType);
        trace.setDetectedMinRating(detectedMinRating);
        trace.setTrustedOnly(trustedOnly);
        trace.setExtractedKeywords(keywords.stream().limit(8).collect(Collectors.toList()));
        applyContextToTrace(trace, context, useContext);

        RagChatResponse response = new RagChatResponse();
        response.setAnswer(answer);
        response.setRecommendations(recommendations);
        response.setTrace(trace);
        response.setSuggestedFollowUps(buildFollowUps(detectedVibes, detectedType));
        return response;
    }

    private List<RagRecommendation> retrieveVenues(
            List<Venue> allVenues,
            String rawQuery,
            String normQuery,
            List<String> keywords,
            List<String> detectedVibes,
            List<String> excludedVibes,
            String detectedType,
            String excludedType,
            Double detectedMinRating,
            boolean trustedOnly,
            Set<Integer> excludedVenueIds,
            int topK,
            boolean allowRelaxedFallback) {
        return retrieveVenues(allVenues, rawQuery, normQuery, keywords, detectedVibes, excludedVibes,
                detectedType, excludedType, detectedMinRating, trustedOnly, excludedVenueIds, topK,
                allowRelaxedFallback, null);
    }

    private List<RagRecommendation> retrieveVenues(
            List<Venue> allVenues,
            String rawQuery,
            String normQuery,
            List<String> keywords,
            List<String> detectedVibes,
            List<String> excludedVibes,
            String detectedType,
            String excludedType,
            Double detectedMinRating,
            boolean trustedOnly,
            Set<Integer> excludedVenueIds,
            int topK,
            boolean allowRelaxedFallback,
            WeatherService.ContextSnapshot context) {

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

        List<ScoredVenue> scored = new ArrayList<>();

        for (Venue v : allVenues) {
            if (excludedVenueIds.contains(v.getId())) continue;
            if (detectedType != null && !detectedType.equalsIgnoreCase(v.getType())) continue;
            if (excludedType != null && excludedType.equalsIgnoreCase(v.getType())) continue;
            if (!excludedVibes.isEmpty() && hasAnyExcludedVibeDominant(v, excludedVibes)) continue;

            double venueRating = Math.round(v.getRating() * 2.0) / 2.0;
            if (detectedMinRating != null && venueRating < detectedMinRating) continue;

            List<Review> reviews = venueRepository.getReviewsForVenue(v.getId());
            boolean hasTrusted = reviews.stream().anyMatch(Review::isTrusted);
            if (trustedOnly && !hasTrusted) continue;

            double cos = cosineSimilarity(queryVec, docVectors.get(v.getId()));
            double vibeScore = computeVibeMatchScore(v, detectedVibes);
            QuoteMatch bestQuote = findBestMatchingReview(v, reviews, keywords, detectedVibes);
            double reviewScore = bestQuote.score;

            // Whole-word / long-prefix matching on name/street/cuisine (prevents false substring hits like "imi" inside "chimie")
            double directBoost = 0.0;
            Set<String> nameTokens = new HashSet<>(tokenize(normalize(v.getName())));
            Set<String> streetTokens = new HashSet<>(tokenize(normalize(v.getStreet())));
            Set<String> cuisineTokens = new HashSet<>(tokenize(normalize(v.getCuisine())));
            int directKeywordHits = 0;
            for (String kw : keywords) {
                if (kw.length() >= 3) {
                    boolean hit = false;
                    if (matchesTokenSet(nameTokens, kw)) { directBoost += 0.35; hit = true; }
                    if (matchesTokenSet(streetTokens, kw)) { directBoost += 0.25; hit = true; }
                    if (matchesTokenSet(cuisineTokens, kw)) { directBoost += 0.22; hit = true; }
                    if (hit) directKeywordHits++;
                }
            }
            directBoost = Math.min(0.6, directBoost);

            double ratingQuality = Math.max(0.0, (venueRating - 3.0) / 2.0);
            double trustBonus = hasTrusted ? 0.07 : 0.0;
            double contextBoost = computeContextBoost(v, context);

            double semanticEvidence = vibeScore + cos + directBoost + (bestQuote.matchedKeyword != null ? 0.25 : 0.0);

            double totalScore;
            if (!detectedVibes.isEmpty()) {
                totalScore = 0.42 * vibeScore
                        + 0.28 * cos
                        + 0.16 * reviewScore
                        + 0.08 * ratingQuality
                        + directBoost
                        + trustBonus
                        + contextBoost;
            } else {
                totalScore = 0.44 * cos
                        + 0.26 * reviewScore
                        + 0.14 * ratingQuality
                        + directBoost
                        + trustBonus
                        + contextBoost;
            }

            // Require genuine semantic evidence when no structural constraint was requested
            if (!rawQuery.isBlank() && detectedType == null && detectedMinRating == null && !trustedOnly) {
                if (semanticEvidence < 0.18) continue;
                // Avoid accidental single short-token coincidence on multi-word off-topic queries
                if (detectedVibes.isEmpty() && !allowRelaxedFallback && keywords.size() >= 2 && directKeywordHits == 0 && cos < 0.20 && bestQuote.matchedKeyword == null) {
                    continue;
                }
            }

            scored.add(new ScoredVenue(v, totalScore, cos, vibeScore, reviewScore, bestQuote, hasTrusted, reviews.size(), contextBoost));
        }

        if (scored.isEmpty() && allowRelaxedFallback && !allVenues.isEmpty()) {
            for (Venue v : allVenues) {
                if (excludedVenueIds.contains(v.getId())) continue;
                if (detectedType != null && !detectedType.equalsIgnoreCase(v.getType())) continue;
                if (excludedType != null && excludedType.equalsIgnoreCase(v.getType())) continue;
                List<Review> reviews = venueRepository.getReviewsForVenue(v.getId());
                double cos = cosineSimilarity(queryVec, docVectors.get(v.getId()));
                double vibeScore = computeVibeMatchScore(v, detectedVibes);
                QuoteMatch bestQuote = findBestMatchingReview(v, reviews, keywords, detectedVibes);
                double contextBoost = computeContextBoost(v, context);
                double score = 0.45 * vibeScore + 0.35 * cos + 0.15 * bestQuote.score + 0.05 * (v.getRating() / 5.0) + contextBoost;
                scored.add(new ScoredVenue(v, score, cos, vibeScore, bestQuote.score, bestQuote,
                        reviews.stream().anyMatch(Review::isTrusted), reviews.size(), contextBoost));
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
            recommendations.add(buildRecommendation(sv, detectedVibes, keywords, maxScore));
        }
        return recommendations;
    }

    private boolean matchesTokenSet(Set<String> tokens, String kw) {
        if (tokens.contains(kw)) return true;
        if (kw.length() >= 5) {
            for (String tok : tokens) {
                if (tok.startsWith(kw) || (tok.length() >= 5 && kw.startsWith(tok))) {
                    return true;
                }
            }
        }
        return false;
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
        out.put("engineMode", isGeminiConfigured() ? ("Agentic RAG • Gemini (" + lastActiveGeminiModel + ") + Hybrid Vector Store") : "Hybrid TF-IDF Cosine Vector Store + Grounded Local Synthesizer");
        out.put("topVibes", topVibes);
        out.put("ratingHistogram", ratingHistogram);
        out.put("topStreets", topStreets);
        out.put("topGems", topGems);
        try {
            out.put("weatherContext", weatherService.getContextSnapshot().toMap());
        } catch (Exception ignored) {
            // never break status endpoint for weather
        }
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
            Set<String> commentTokens = new HashSet<>(tokenize(normC));
            double score = 0.0;
            String matchedKw = null;
            for (String kw : keywords) {
                if (kw.length() >= 3 && matchesTokenSet(commentTokens, kw)) {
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
        rec.setContextBoostApplied(Math.round(sv.contextBoost * 1000.0) / 1000.0);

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
        if (sv.contextBoost > 0.04) {
            reasons.add("🌦️ Potrivit acum (+" + Math.round(sv.contextBoost * 100) + " ctx)");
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
        return synthesizeGroundedLocalAnswer(rawQuery, recs, detectedVibes, detectedType, minRating, trustedOnly, isRefinement, null);
    }

    private String synthesizeGroundedLocalAnswer(
            String rawQuery,
            List<RagRecommendation> recs,
            List<String> detectedVibes,
            String detectedType,
            Double minRating,
            boolean trustedOnly,
            boolean isRefinement,
            WeatherService.ContextSnapshot context) {

        if (recs.isEmpty()) {
            return "Nu am găsit un local care să corespundă exact tuturor filtrelor tale. Încearcă o căutare puțin mai largă — de exemplu *„restaurant fancy & romantic”*, *„local horror / misterios”* sau *„cafenea liniștită de lucrat”*.";
        }

        StringBuilder sb = new StringBuilder();
        String contextPrefix = buildContextPrefix(context);
        if (contextPrefix != null) {
            sb.append(contextPrefix).append("\n\n");
        }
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

    // =========================================================================
    // TRUE AGENTIC RAG ENGINE — Native Google Gemini Function Calling + Hybrid TF-IDF
    // =========================================================================

    private RagChatResponse tryAgenticChatWithGemini(
            String rawQuery,
            int topK,
            List<String> activeVibes,
            List<ChatTurn> history,
            List<Venue> allVenues,
            List<Integer> prevVenueIds,
            List<String> prevVibes,
            String prevType,
            long startNs,
            WeatherService.ContextSnapshot context,
            boolean useContext) {
        if (!isGeminiConfigured()) return null;

        try {
            ObjectNode systemInstruction = buildGeminiSystemInstruction(allVenues.size(), context);
            ArrayNode tools = buildGeminiToolsDeclaration();
            ArrayNode contents = buildGeminiContents(rawQuery, activeVibes, history, allVenues);

            // Turn 1: Ask Gemini to decide naturally whether to reply directly OR invoke our Cluj RAG tools
            GeminiCallResult turn1 = callGeminiAgentEndpoint(null, systemInstruction, contents, tools, null, 0.65, 3072);
            if (turn1 == null || turn1.modelContent == null) {
                return null;
            }

            JsonNode parts1 = turn1.modelContent.path("parts");
            List<JsonNode> functionCallParts = new ArrayList<>();
            if (parts1.isArray()) {
                for (JsonNode p : parts1) {
                    if (p.has("functionCall")) {
                        functionCallParts.add(p);
                    }
                }
            }

            // Case A: Direct natural LLM reply (general conversation, coding/OpenGL, people, advice, chitchat)
            if (functionCallParts.isEmpty()) {
                String directText = extractVisibleText(parts1);
                if (directText.isBlank()) return null;

                RagTrace trace = new RagTrace();
                trace.setEngine("Gemini LLM (" + turn1.modelUsed + ") • Direct Conversation");
                trace.setIntent("AGENTIC_DIRECT_LLM");
                trace.setLlmUsed(true);
                trace.setIndexedVenues(allVenues.size());
                trace.setIndexedReviews(totalIndexedReviews);
                trace.setVocabularySize(idfMap.size());
                trace.setLatencyMs(Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L));
                applyContextToTrace(trace, context, useContext);

                RagChatResponse resp = new RagChatResponse();
                resp.setAnswer(directText);
                resp.setRecommendations(Collections.emptyList());
                resp.setTrace(trace);
                resp.setSuggestedFollowUps(Collections.emptyList());
                return resp;
            }

            // Case B: Gemini decided to call our Cluj Hybrid RAG tool(s)
            contents.add(turn1.modelContent);

            ObjectNode toolUserTurn = objectMapper.createObjectNode();
            toolUserTurn.put("role", "user");
            ArrayNode toolRespParts = toolUserTurn.putArray("parts");

            List<RagRecommendation> collectedRecs = new ArrayList<>();
            List<String> traceVibes = new ArrayList<>();
            String traceType = null;
            Double traceMinRating = null;
            boolean traceTrustedOnly = false;
            List<String> traceKeywords = new ArrayList<>();
            String primaryToolName = "search_cluj_venues";

            for (JsonNode fcPart : functionCallParts) {
                JsonNode fc = fcPart.path("functionCall");
                String fnName = fc.path("name").asText("");
                String fnId = fc.path("id").asText("");
                JsonNode args = fc.path("args");
                if (!fnName.isBlank()) primaryToolName = fnName;

                ObjectNode toolResultPayload = objectMapper.createObjectNode();

                if ("get_venue_details".equals(fnName)) {
                    String venueNameArg = args.path("venue_name").asText("");
                    int prevIdxArg = args.path("previous_index").asInt(0);
                    Venue found = resolveVenueForDetailsTool(venueNameArg, prevIdxArg, prevVenueIds, allVenues);
                    if (found != null) {
                        List<Review> revs = venueRepository.getReviewsForVenue(found.getId());
                        ScoredVenue sv = new ScoredVenue(found, 0.96, 0.9, 0.9, 0.9,
                                findBestMatchingReview(found, revs, Collections.emptyList(), Collections.emptyList()),
                                revs.stream().anyMatch(Review::isTrusted), revs.size());
                        RagRecommendation rec = buildRecommendation(sv, Collections.emptyList(), Collections.emptyList(), 1.0);
                        rec.setMatchPercent(98);
                        collectedRecs = List.of(rec);

                        toolResultPayload.put("found", true);
                        toolResultPayload.set("venue", buildVenueToolJson(found, rec, revs, true));
                    } else {
                        toolResultPayload.put("found", false);
                        toolResultPayload.put("message", "Nu a fost găsit niciun local cu acest nume în Cluj Explorer.");
                    }
                } else {
                    // search_cluj_venues
                    String toolQuery = args.path("query").asText(rawQuery);
                    String normToolQ = normalize(toolQuery);
                    boolean discoveryMode = args.path("discovery_mode").asBoolean(false);
                    boolean excludePrevious = args.path("exclude_previous").asBoolean(false);
                    boolean trustedOnly = args.path("trusted_only").asBoolean(false)
                            || asksTrustedOnly(normToolQ);

                    List<String> toolVibes = new ArrayList<>();
                    JsonNode vibesNode = args.path("vibes");
                    if (vibesNode.isArray()) {
                        for (JsonNode vn : vibesNode) {
                            String rawV = normalize(vn.asText(""));
                            if (VIBE_LABELS.containsKey(rawV)) {
                                if (!toolVibes.contains(rawV)) toolVibes.add(rawV);
                            } else {
                                for (String mapped : extractVibes(rawV)) {
                                    if (!toolVibes.contains(mapped)) toolVibes.add(mapped);
                                }
                            }
                        }
                    }
                    for (String extracted : extractVibes(normToolQ)) {
                        if (!toolVibes.contains(extracted)) toolVibes.add(extracted);
                    }

                    List<String> toolExcludedVibes = new ArrayList<>();
                    JsonNode exVibesNode = args.path("excluded_vibes");
                    if (exVibesNode.isArray()) {
                        for (JsonNode ev : exVibesNode) {
                            String rawEv = normalize(ev.asText(""));
                            if (VIBE_LABELS.containsKey(rawEv)) toolExcludedVibes.add(rawEv);
                            else toolExcludedVibes.addAll(extractVibes(rawEv));
                        }
                    }
                    toolVibes.removeAll(toolExcludedVibes);

                    String toolType = normalizeVenueTypeArg(args.path("venue_type").asText(""));
                    String toolExcludedType = normalizeVenueTypeArg(args.path("excluded_type").asText(""));
                    Double toolMinRating = (args.has("min_rating") && args.path("min_rating").isNumber())
                            ? Double.valueOf(args.path("min_rating").asDouble())
                            : extractMinRating(normToolQ);

                    Set<Integer> excludedIds = new HashSet<>();
                    if (excludePrevious && !prevVenueIds.isEmpty()) {
                        excludedIds.addAll(prevVenueIds);
                        if (toolVibes.isEmpty() && !prevVibes.isEmpty()) {
                            for (String pv : prevVibes) {
                                if (!toolExcludedVibes.contains(pv)) toolVibes.add(pv);
                            }
                        }
                        if (toolType == null && prevType != null && !prevType.equals(toolExcludedType)) {
                            toolType = prevType;
                        }
                    }

                    List<String> toolKeywords = tokenize(normToolQ);
                    List<RagRecommendation> recs;
                    if (discoveryMode && toolVibes.isEmpty() && toolType == null && toolMinRating == null) {
                        recs = buildCuratedShowcaseRecommendations(allVenues, excludedIds);
                    } else {
                        recs = retrieveVenues(
                                allVenues, toolQuery, normToolQ, toolKeywords,
                                toolVibes, toolExcludedVibes, toolType, toolExcludedType,
                                toolMinRating, trustedOnly, excludedIds, topK, true, context
                        );
                    }

                    collectedRecs = recs;
                    traceVibes = toolVibes;
                    traceType = toolType;
                    traceMinRating = toolMinRating;
                    traceTrustedOnly = trustedOnly;
                    traceKeywords = toolKeywords;

                    toolResultPayload.put("count", recs.size());
                    ArrayNode venuesArr = toolResultPayload.putArray("venues");
                    for (RagRecommendation rec : recs) {
                        Venue vObj = allVenues.stream().filter(x -> x.getId() == rec.getVenueId()).findFirst().orElse(null);
                        List<Review> revs = vObj != null ? venueRepository.getReviewsForVenue(vObj.getId()) : Collections.emptyList();
                        venuesArr.add(buildVenueToolJson(vObj, rec, revs, false));
                    }
                }

                ObjectNode fnRespWrapper = objectMapper.createObjectNode();
                ObjectNode fnRespBody = fnRespWrapper.putObject("functionResponse");
                if (!fnId.isBlank()) fnRespBody.put("id", fnId);
                fnRespBody.put("name", fnName);
                fnRespBody.set("response", toolResultPayload);
                toolRespParts.add(fnRespWrapper);
            }

            contents.add(toolUserTurn);

            // Turn 2: Synthesize grounded natural Romanian answer using the EXACT model that produced the tool call
            GeminiCallResult turn2 = callGeminiAgentEndpoint(
                    turn1.modelUsed, systemInstruction, contents, tools, null, 0.5, 1200);
            String finalAnswer = (turn2 != null && turn2.modelContent != null)
                    ? extractVisibleText(turn2.modelContent.path("parts"))
                    : "";

            if (finalAnswer.isBlank()) {
                finalAnswer = synthesizeGroundedLocalAnswer(
                        rawQuery, collectedRecs, traceVibes, traceType, traceMinRating, traceTrustedOnly, false, context);
            }

            RagTrace trace = new RagTrace();
            trace.setEngine("Agentic RAG • Gemini (" + turn1.modelUsed + ") + Hybrid TF-IDF"
                    + (context != null ? " + Context Re-rank" : ""));
            trace.setIntent("AGENTIC_TOOL_" + primaryToolName.toUpperCase(Locale.ROOT));
            trace.setLlmUsed(true);
            trace.setIndexedVenues(allVenues.size());
            trace.setIndexedReviews(totalIndexedReviews);
            trace.setVocabularySize(idfMap.size());
            trace.setLatencyMs(Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L));
            trace.setDetectedVibes(traceVibes);
            trace.setDetectedType(traceType);
            trace.setDetectedMinRating(traceMinRating);
            trace.setTrustedOnly(traceTrustedOnly);
            trace.setExtractedKeywords(traceKeywords.stream().limit(8).collect(Collectors.toList()));
            applyContextToTrace(trace, context, useContext);

            RagChatResponse resp = new RagChatResponse();
            resp.setAnswer(finalAnswer);
            resp.setRecommendations(collectedRecs);
            resp.setTrace(trace);
            resp.setSuggestedFollowUps(collectedRecs.isEmpty() ? Collections.emptyList() : buildFollowUps(traceVibes, traceType));
            return resp;

        } catch (Exception ex) {
            System.err.println("[Cluj Vibe AI] Agentic Gemini error: " + ex.getClass().getSimpleName() + ": " + ex.getMessage());
            return null;
        }
    }

    private ObjectNode buildGeminiSystemInstruction(int totalVenues) {
        return buildGeminiSystemInstruction(totalVenues, null);
    }

    private ObjectNode buildGeminiSystemInstruction(int totalVenues, WeatherService.ContextSnapshot context) {
        String prompt = "Ești Cluj Vibe AI, un asistent inteligent, natural și relaxat bazat pe Google Gemini, integrat în aplicația Cluj Explorer (Cluj-Napoca).\n\n"
                + "STIL ȘI CONVERSAȚIE NATURALĂ:\n"
                + "- Răspunde natural, uman și direct în limba română, adaptându-te la tonul utilizatorului (prietenos/casual la glume și saluturi, precis și tehnic la întrebări de programare sau știință).\n"
                + "- Poți răspunde liber și complet la ORICE întrebare generală (programare, OpenGL, C++, CUDA, matematică, sfaturi, conversație obișnuită) FĂRĂ să redirecționezi forțat spre restaurante și FĂRĂ să apelezi vreun tool de localuri.\n"
                + "- Dacă utilizatorul întreabă de o persoană pe care nu o cunoști cu certitudine (ex. un prieten, coleg sau profesor local), spune sincer și firesc că nu știi sigur despre cine e vorba — NU inventa biografii și NU căuta numele respectiv printre restaurante.\n\n"
                + "UNELTE CLUJ EXPLORER (HYBRID RAG peste " + totalVenues + " localuri și " + totalIndexedReviews + " recenzii reale din Cluj-Napoca):\n"
                + "- Apelează `search_cluj_venues` DOAR când utilizatorul caută restaurante, cafenele, baruri, mâncare, băuturi, vibe-uri (fancy, horror, gotic, romantic, rooftop, studiu, party, tradițional etc.), idei de ieșit în Cluj sau cere alternative/rafinări la recomandări.\n"
                + "- Apelează `get_venue_details` când utilizatorul cere detalii, recenzii, adresă sau comparații despre un local concret din Cluj sau despre unul dintre localurile recomandate anterior (ex: 'primul', 'al doilea').\n"
                + "- Când primești rezultate de la unelte, recomandă STRICT localuri reale din acele rezultate (nu inventa nume!). Pune numele localurilor cu **bold**, menționează vibe-ul relevant și citează natural din recenziile reale.";
        if (context != null) {
            prompt += "\n\nCONTEXT LIVE CLUJ-NAPOCA (Europe/Bucharest):\n"
                    + "- Vreme: " + context.getWeatherSummaryRo() + " (stare=" + context.getWeatherState()
                    + ", slot orar=" + context.getTimeSlot() + ", mod=" + context.getModeLabel() + ").\n"
                    + "- Când recomanzi localuri, menționează NATURAL de ce se potrivesc momentului (ploaie→interior cozy; soare→terasă/rooftop; dimineață→cafea/brunch; noapte→cocktail/party). Nu inventa vremea — folosește doar aceste date.";
        }
        ObjectNode sys = objectMapper.createObjectNode();
        sys.putArray("parts").addObject().put("text", prompt);
        return sys;
    }

    private ArrayNode buildGeminiToolsDeclaration() {
        ArrayNode tools = objectMapper.createArrayNode();
        ObjectNode toolObj = tools.addObject();
        ArrayNode decls = toolObj.putArray("functionDeclarations");

        // Tool 1: search_cluj_venues
        ObjectNode searchDecl = decls.addObject();
        searchDecl.put("name", "search_cluj_venues");
        searchDecl.put("description", "Caută restaurante, cafenele și baruri reale din baza Cluj Explorer (398 localuri, 1009 recenzii, voturi de vibe). Apelează DOAR când utilizatorul caută un local, mâncare, cafea, băuturi, vibe sau idei de ieșit în Cluj.");
        ObjectNode searchParams = searchDecl.putObject("parameters");
        searchParams.put("type", "OBJECT");
        ObjectNode sp = searchParams.putObject("properties");
        sp.putObject("query").put("type", "STRING").put("description", "Descriere semantică a atmosferei, mâncării, străzii sau recenziilor căutate.");
        ObjectNode vibesProp = sp.putObject("vibes");
        vibesProp.put("type", "ARRAY");
        vibesProp.put("description", "Vibe-uri relevante din: luxury, romantic, cozy, chill, terrace, aesthetic, specialty, fastcasual, healthy, business, family, traditional, historic, study, petfriendly, artsy, lively, party, cocktail, underground, jazzy, rooftop, horror, scary, gothic, mysterious, dreamy, peaceful, quirky, nostalgic.");
        vibesProp.putObject("items").put("type", "STRING");
        sp.putObject("venue_type").put("type", "STRING").put("description", "Opțional: 'restaurant' sau 'cafe'. Omite dacă nu e specificat.");
        ObjectNode exVibesProp = sp.putObject("excluded_vibes");
        exVibesProp.put("type", "ARRAY");
        exVibesProp.put("description", "Vibe-uri de exclus (ex: 'terrace' dacă a zis fără terasă).");
        exVibesProp.putObject("items").put("type", "STRING");
        sp.putObject("excluded_type").put("type", "STRING").put("description", "Opțional: 'cafe' sau 'restaurant' de exclus.");
        sp.putObject("min_rating").put("type", "NUMBER").put("description", "Rating minim între 1.0 și 5.0 dacă utilizatorul cere minim 4.5 sau 5 stele.");
        sp.putObject("trusted_only").put("type", "BOOLEAN").put("description", "true doar dacă utilizatorul cere recenzii verificate cu bon fiscal.");
        sp.putObject("exclude_previous").put("type", "BOOLEAN").put("description", "true dacă utilizatorul cere 'altceva' / alte variante față de cele arătate anterior.");
        sp.putObject("discovery_mode").put("type", "BOOLEAN").put("description", "true dacă utilizatorul e nehotărât ('nu știu ce vreau', 'surprinde-mă') și vrea 3 stiluri diferite din Cluj.");
        searchParams.putArray("required").add("query");

        // Tool 2: get_venue_details
        ObjectNode detailsDecl = decls.addObject();
        detailsDecl.put("name", "get_venue_details");
        detailsDecl.put("description", "Returnează detalii complete, distribuția de vibe-uri și recenziile reale pentru un local anume din Cluj sau pentru unul dintre localurile recomandate anterior.");
        ObjectNode detParams = detailsDecl.putObject("parameters");
        detParams.put("type", "OBJECT");
        ObjectNode dp = detParams.putObject("properties");
        dp.putObject("venue_name").put("type", "STRING").put("description", "Numele localului din Cluj (ex: 'Baracca', 'Enigma Café').");
        dp.putObject("previous_index").put("type", "INTEGER").put("description", "Poziția 1-based din lista anterioară de recomandări (1=primul, 2=al doilea, 3=al treilea).");

        return tools;
    }

    private ArrayNode buildGeminiContents(String rawQuery, List<String> activeVibes, List<ChatTurn> history, List<Venue> allVenues) {
        Map<Integer, Venue> byId = new HashMap<>();
        for (Venue v : allVenues) byId.put(v.getId(), v);

        ArrayNode contents = objectMapper.createArrayNode();
        String lastRole = null;

        if (history != null) {
            for (ChatTurn turn : history) {
                String text = turn.getText() != null ? turn.getText().trim() : "";
                if (text.isBlank()) continue;
                String role = "assistant".equalsIgnoreCase(turn.getRole()) ? "model" : "user";
                // Gemini contents should start with a user turn
                if (contents.isEmpty() && !"user".equals(role)) continue;

                if ("model".equals(role) && turn.getRecommendedVenueIds() != null && !turn.getRecommendedVenueIds().isEmpty()) {
                    StringBuilder ref = new StringBuilder(text).append("\n[Carduri localuri afișate anterior: ");
                    int idx = 1;
                    for (Integer vid : turn.getRecommendedVenueIds()) {
                        Venue v = byId.get(vid);
                        if (v != null) {
                            if (idx > 1) ref.append("; ");
                            ref.append("#").append(idx).append(" ").append(v.getName());
                            idx++;
                        }
                    }
                    ref.append("]");
                    text = ref.toString();
                }

                if (role.equals(lastRole) && !contents.isEmpty()) {
                    ObjectNode prevNode = (ObjectNode) contents.get(contents.size() - 1);
                    ArrayNode prevParts = (ArrayNode) prevNode.get("parts");
                    prevParts.addObject().put("text", text);
                } else {
                    ObjectNode msg = contents.addObject();
                    msg.put("role", role);
                    msg.putArray("parts").addObject().put("text", text);
                    lastRole = role;
                }
            }
        }

        String finalUserMsg = rawQuery;
        if (activeVibes != null && !activeVibes.isEmpty()) {
            finalUserMsg = rawQuery + "\n[Filtre active pe hartă: " + String.join(", ", activeVibes) + "]";
        }

        if ("user".equals(lastRole) && !contents.isEmpty()) {
            ObjectNode prevNode = (ObjectNode) contents.get(contents.size() - 1);
            ((ArrayNode) prevNode.get("parts")).addObject().put("text", finalUserMsg);
        } else {
            ObjectNode msg = contents.addObject();
            msg.put("role", "user");
            msg.putArray("parts").addObject().put("text", finalUserMsg);
        }

        return contents;
    }

    private GeminiCallResult callGeminiAgentEndpoint(
            String pinnedModel,
            ObjectNode systemInstruction,
            ArrayNode contents,
            ArrayNode tools,
            ObjectNode toolConfig,
            double temperature,
            int maxTokens) {
        LinkedHashSet<String> candidateModels = new LinkedHashSet<>();
        if (pinnedModel != null && !pinnedModel.isBlank()) {
            candidateModels.add(pinnedModel);
        } else {
            if (geminiModel != null && !geminiModel.isBlank()) candidateModels.add(geminiModel.trim());
            candidateModels.add("gemini-3.5-flash-lite");
            candidateModels.add("gemini-3-flash-preview");
            candidateModels.add("gemini-3.8-flash");
        }

        for (String model : candidateModels) {
            try {
                ObjectNode body = objectMapper.createObjectNode();
                if (systemInstruction != null) body.set("systemInstruction", systemInstruction);
                body.set("contents", contents);
                if (tools != null) body.set("tools", tools);
                if (toolConfig != null) body.set("toolConfig", toolConfig);
                ObjectNode genCfg = body.putObject("generationConfig");
                genCfg.put("temperature", temperature);
                genCfg.put("maxOutputTokens", maxTokens);

                String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                        + model + ":generateContent";

                // Key goes in a header, not the URL: URLs end up in logs, proxies and error messages
                HttpRequest httpReq = HttpRequest.newBuilder()
                        .uri(URI.create(endpoint))
                        .header("Content-Type", "application/json")
                        .header("x-goog-api-key", geminiApiKey)
                        .timeout(Duration.ofSeconds(20))
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                        .build();

                HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    JsonNode root = objectMapper.readTree(resp.body());
                    JsonNode modelContent = root.path("candidates").path(0).path("content");
                    if (modelContent.has("parts") && modelContent.path("parts").isArray() && !modelContent.path("parts").isEmpty()) {
                        this.lastActiveGeminiModel = model;
                        return new GeminiCallResult(model, modelContent);
                    }
                } else {
                    System.err.println("[Cluj Vibe AI] Gemini HTTP " + resp.statusCode() + " (" + model + "): " + resp.body());
                    if (resp.statusCode() == 401 || resp.statusCode() == 403) {
                        break;
                    }
                }
            } catch (Exception ex) {
                System.err.println("[Cluj Vibe AI] Gemini call exception (" + model + "): " + ex.getMessage());
                // Try next model in cascade
            }
        }
        return null;
    }

    private String extractVisibleText(JsonNode parts) {
        if (parts == null || !parts.isArray()) return "";
        StringBuilder sb = new StringBuilder();
        for (JsonNode p : parts) {
            if (p.path("thought").asBoolean(false)) continue;
            String txt = p.path("text").asText("");
            if (!txt.isBlank()) {
                if (!sb.isEmpty()) sb.append("\n");
                sb.append(txt.trim());
            }
        }
        return sb.toString();
    }

    private String normalizeVenueTypeArg(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String n = normalize(raw);
        if (n.contains("caf")) return "cafe";
        if (n.contains("rest")) return "restaurant";
        return null;
    }

    private Venue resolveVenueForDetailsTool(String venueNameArg, int prevIdxArg, List<Integer> prevVenueIds, List<Venue> allVenues) {
        if (venueNameArg != null && !venueNameArg.isBlank()) {
            String target = normalize(venueNameArg);
            Venue best = null;
            int bestScore = 0;
            for (Venue v : allVenues) {
                String vn = normalize(v.getName());
                if (vn.equals(target)) return v;
                if (vn.contains(target) || target.contains(vn)) {
                    int s = Math.min(vn.length(), target.length());
                    if (s > bestScore) {
                        bestScore = s;
                        best = v;
                    }
                }
            }
            if (best != null) return best;
        }
        if (prevIdxArg >= 1 && !prevVenueIds.isEmpty()) {
            int idx = Math.max(0, Math.min(prevVenueIds.size() - 1, prevIdxArg - 1));
            int id = prevVenueIds.get(idx);
            return allVenues.stream().filter(v -> v.getId() == id).findFirst().orElse(null);
        }
        return null;
    }

    private List<RagRecommendation> buildCuratedShowcaseRecommendations(List<Venue> allVenues, Set<Integer> excludedIds) {
        int[] showcaseIds = {1, 21, 6, 20, 139, 10};
        List<RagRecommendation> recs = new ArrayList<>();
        for (int id : showcaseIds) {
            if (recs.size() >= 3) break;
            if (excludedIds.contains(id)) continue;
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
        return recs;
    }

    private ObjectNode buildVenueToolJson(Venue v, RagRecommendation rec, List<Review> revs, boolean includeMoreReviews) {
        ObjectNode node = objectMapper.createObjectNode();
        node.put("name", rec.getName());
        node.put("type", rec.getType());
        node.put("street", rec.getStreet() != null ? rec.getStreet() : "Cluj-Napoca");
        if (rec.getCuisine() != null && !rec.getCuisine().isBlank()) node.put("cuisine", rec.getCuisine());
        node.put("rating", rec.getRating());
        node.put("matchPercent", rec.getMatchPercent());

        if (v != null && v.getVibeVotes() != null && !v.getVibeVotes().isEmpty()) {
            int totalVotes = v.getVibeVotes().values().stream().mapToInt(Integer::intValue).sum();
            ArrayNode topVibes = node.putArray("vibeDistribution");
            v.getVibeVotes().entrySet().stream()
                    .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                    .limit(4)
                    .forEach(e -> {
                        int pct = totalVotes > 0 ? (int) Math.round(e.getValue() * 100.0 / totalVotes) : 0;
                        topVibes.add(VIBE_LABELS.getOrDefault(e.getKey(), e.getKey()) + " " + pct + "%");
                    });
        }

        ArrayNode reasonsArr = node.putArray("matchedReasons");
        for (String r : rec.getMatchedReasons()) reasonsArr.add(r);

        if (includeMoreReviews && revs != null && !revs.isEmpty()) {
            ArrayNode revArr = node.putArray("reviews");
            revs.stream().limit(4).forEach(r -> {
                ObjectNode ro = revArr.addObject();
                ro.put("author", r.getAuthor() != null ? r.getAuthor() : "Oaspete");
                ro.put("rating", r.getRating());
                ro.put("trustedReceipt", r.isTrusted());
                ro.put("comment", r.getComment() != null ? r.getComment() : "");
            });
        } else if (rec.getHighlightedQuote() != null) {
            node.put("highlightedReview", rec.getHighlightedQuote());
            node.put("highlightedAuthor", rec.getHighlightedAuthor() != null ? rec.getHighlightedAuthor() : "Oaspete");
            node.put("verifiedReceipt", rec.isHighlightedTrusted());
        }
        return node;
    }

    private static class GeminiCallResult {
        final String modelUsed;
        final JsonNode modelContent;

        GeminiCallResult(String modelUsed, JsonNode modelContent) {
            this.modelUsed = modelUsed;
            this.modelContent = modelContent;
        }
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
        Integer ordinal = followUpIndex(normQuery, prevVenueIds.size());
        int idx = ordinal != null ? ordinal : 0; // "mai multe despre el" without a position = the first one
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

    // Whole words only: "prima" but not "primarie"/"primavara"; "a doua" (the second) but not
    // "doua persoane"; a digit only as a position ("al 2-lea", "nr. 2", "#2" or just "2"), not "2 persoane".
    // ...and not everyday phrases: "prima intalnire" (first date), "prima data", "a doua zi", "ultima ora"
    private static final String NOT_A_POSITION = "(?!\\s+(?:intalnire|data|oara|zi|vizita|vreme|ora)\\b)";
    private static final Pattern ORDINAL_FIRST = Pattern.compile("\\b(?:primul|prima|primului|primei)\\b" + NOT_A_POSITION);
    private static final Pattern ORDINAL_SECOND = Pattern.compile("\\b(?:al doilea|doilea|a doua)\\b" + NOT_A_POSITION);
    private static final Pattern ORDINAL_THIRD = Pattern.compile("\\b(?:al treilea|treilea|a treia)\\b");
    private static final Pattern ORDINAL_FOURTH = Pattern.compile("\\b(?:al patrulea|patrulea|a patra)\\b");
    private static final Pattern ORDINAL_LAST = Pattern.compile("\\b(?:ultimul|ultima|ultimului|ultimei)\\b" + NOT_A_POSITION);
    private static final Pattern ORDINAL_DIGIT = Pattern.compile(
            "(?:\\b(?:al|a|nr\\.?|numarul|locul)\\s*|#)([1-9])(?:\\s*-?\\s*(?:lea|a))?\\b|\\b([1-9])\\s*-?\\s*(?:lea|a)\\b|^\\s*([1-9])\\s*[.!?]?\\s*$");
    private static final Pattern DETAIL_PHRASES = Pattern.compile(
            "\\b(?:mai multe despre|detalii despre|ce recenzii are|compara|compara-le)\\b"
            // "where is it?" only when the question ends there; "unde exista o cafenea" is a new search
            + "|\\bunde (?:e|este|se afla)\\s*(?:el|ea|acesta|aceasta|asta|localul|locul|restaurantul|cafeneaua)?\\s*\\??\\s*$");

    /** 0-based position the user points at in the previous list, or null if they don't name one. */
    private Integer followUpIndex(String n, int listSize) {
        Matcher digit = ORDINAL_DIGIT.matcher(n);
        if (digit.find()) {
            String d = digit.group(1) != null ? digit.group(1) : digit.group(2) != null ? digit.group(2) : digit.group(3);
            return Integer.parseInt(d) - 1;
        }
        if (ORDINAL_LAST.matcher(n).find()) return Math.max(0, listSize - 1);
        if (ORDINAL_SECOND.matcher(n).find()) return 1;
        if (ORDINAL_THIRD.matcher(n).find()) return 2;
        if (ORDINAL_FOURTH.matcher(n).find()) return 3;
        if (ORDINAL_FIRST.matcher(n).find()) return 0;
        return null;
    }

    private boolean isDetailFollowUp(String n) {
        return followUpIndex(n, 1) != null || DETAIL_PHRASES.matcher(n).find();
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

    private boolean isPersonOrOffTopicQuestion(String n) {
        if (n.contains("il stii pe ") || n.contains("o stii pe ") || n.contains("ii stii pe ")
                || n.contains("stii cine e ") || n.contains("cine este ") || n.contains("cine e ")) {
            return true;
        }
        return n.matches(".*\\b(opengl|glsl|vulkan|directx|cuda|shader|cod|python|java|javascript|react|spring|implementare|algoritm|functie|matrice|ecuatie)\\b.*");
    }

    private boolean hasDirectVenueOrFoodKeyword(String normQuery, List<Venue> allVenues) {
        String[] foodOrPlaceHints = {
                "paste", "pizza", "burger", "sushi", "vin", "bere", "friptura", "steak", "ramen",
                "tacos", "desert", "tort", "mic dejun", "brunch", "ciorba", "sarmale", "vegan",
                "piezisa", "eroilor", "napoca", "unirii", "muzeului", "cetatuie", "manastur", "zorilor",
                "maniu", "universitatii", "decebal", "memorandumului", "faget"
        };
        for (String h : foodOrPlaceHints) {
            Pattern p = Pattern.compile("(?<![a-z0-9])" + Pattern.quote(h) + "(?![a-z0-9])");
            if (p.matcher(normQuery).find()) return true;
        }
        for (Venue v : allVenues) {
            String vn = normalize(v.getName());
            if (vn.length() >= 4) {
                Pattern p = Pattern.compile("(?<![a-z0-9])" + Pattern.quote(vn) + "(?![a-z0-9])");
                if (p.matcher(normQuery).find()) {
                    return true;
                }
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

    // Whole words only: "bon"/"bonuri" (receipt) but not "carbonara"/"bonus"; "top" but not "laptop"/"stop".
    private static final Pattern TRUSTED_ONLY_WORDS = Pattern.compile(
            "\\b(?:bon(?:ul|uri|urile|ului)?|verificat\\w*|trusted|chitant\\w*)\\b");
    private static final Pattern TOP_WORDS = Pattern.compile("\\b(?:top|(?:cel|cea|cele|cei) mai bun\\w*)\\b");
    // A number followed by one of these is a quantity ("peste 4 persoane"), not a rating
    private static final String NOT_A_RATING =
            "(?!\\s*(?:persoan\\w*|oameni|lei|ron|euro|eur|minute|min|ore|h|km|m|metri|ani)\\b)";

    private boolean asksTrustedOnly(String normQuery) {
        return TRUSTED_ONLY_WORDS.matcher(normQuery).find();
    }

    private Double extractMinRating(String normQuery) {
        Matcher m = Pattern.compile("(?:\\b(?:peste|minim|min|stele|rating|nota)|>=)\\s*([1-5](?:[\\.,]5)?)(?![\\d.,])" + NOT_A_RATING).matcher(normQuery);
        if (m.find()) {
            try {
                return Double.parseDouble(m.group(1).replace(',', '.'));
            } catch (NumberFormatException ignored) {}
        }
        Matcher m2 = Pattern.compile("(?<![\\d.,])([1-5](?:[\\.,]5)?)\\s*(?:\\+|stele|★)").matcher(normQuery);
        if (m2.find()) {
            try {
                return Double.parseDouble(m2.group(1).replace(',', '.'));
            } catch (NumberFormatException ignored) {}
        }
        if (TOP_WORDS.matcher(normQuery).find() || normQuery.contains("5 stele")) {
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

    // =========================================================================
    // CONTEXTUAL RE-RANKING (Weather + Time-of-day)
    // =========================================================================

    private void applyContextToTrace(RagTrace trace, WeatherService.ContextSnapshot context, boolean useContext) {
        trace.setUseContext(useContext);
        if (context != null) {
            trace.setWeatherContext(context.toMap());
            trace.setTimeSlot(context.getTimeSlot().name());
        }
    }

    private double computeContextBoost(Venue v, WeatherService.ContextSnapshot context) {
        if (context == null || v == null) return 0.0;
        Map<String, Integer> votes = v.getVibeVotes() != null ? v.getVibeVotes() : Map.of();
        int totalVotes = votes.values().stream().mapToInt(Integer::intValue).sum();
        String blob = buildVenueContextBlob(v);

        double boost = 0.0;
        WeatherService.WeatherState ws = context.getWeatherState();
        WeatherService.TimeSlot slot = context.getTimeSlot();

        if (ws == WeatherService.WeatherState.RAINY_COLD
                || ws == WeatherService.WeatherState.SNOW_FREEZING
                || (slot == WeatherService.TimeSlot.EVENING && context.getTemperatureC() < 12)) {
            boost += tagMatchBoost(votes, totalVotes, blob, CONTEXT_INDOOR_TAGS, 0.18);
        }
        if (ws == WeatherService.WeatherState.SUNNY_WARM) {
            boost += tagMatchBoost(votes, totalVotes, blob, CONTEXT_OUTDOOR_TAGS, 0.20);
        }
        if (slot == WeatherService.TimeSlot.MORNING) {
            boost += tagMatchBoost(votes, totalVotes, blob, CONTEXT_MORNING_TAGS, 0.14);
            if ("cafe".equalsIgnoreCase(v.getType())) boost += 0.04;
        }
        if (slot == WeatherService.TimeSlot.LATE_NIGHT) {
            boost += tagMatchBoost(votes, totalVotes, blob, CONTEXT_LATE_NIGHT_TAGS, 0.18);
        }
        return Math.min(0.35, boost);
    }

    private static String buildVenueContextBlob(Venue v) {
        StringBuilder sb = new StringBuilder();
        if (v.getDominantVibe() != null) sb.append(' ').append(normalize(v.getDominantVibe()));
        if (v.getVibe() != null) sb.append(' ').append(normalize(v.getVibe()));
        if (v.getVibes() != null) {
            for (String vb : v.getVibes()) sb.append(' ').append(normalize(vb));
        }
        if (v.getCuisine() != null) sb.append(' ').append(normalize(v.getCuisine()));
        if (v.getReview() != null) sb.append(' ').append(normalize(v.getReview()));
        if (v.getVibeVotes() != null) {
            for (String k : v.getVibeVotes().keySet()) sb.append(' ').append(normalize(k));
        }
        return sb.toString();
    }

    private static double tagMatchBoost(Map<String, Integer> votes, int totalVotes, String blob,
                                        Set<String> tags, double weight) {
        double best = 0.0;
        for (String tag : tags) {
            String t = normalize(tag);
            int cnt = votes.getOrDefault(t, 0);
            if (cnt > 0 && totalVotes > 0) {
                best = Math.max(best, weight * ((double) cnt / totalVotes));
            } else if (blob.contains(t)) {
                best = Math.max(best, weight * 0.45);
            }
        }
        return best;
    }

    private String buildContextPrefix(WeatherService.ContextSnapshot context) {
        if (context == null) return null;
        int temp = (int) Math.round(context.getTemperatureC());
        return switch (context.getWeatherState()) {
            case RAINY_COLD -> "Cum afară sunt **" + temp + "°C** și plouă, am prioritizat localurile **cozy de interior** (Mod "
                    + context.getModeLabel() + ").";
            case SNOW_FREEZING -> "Cu **" + temp + "°C** și vreme de ger, am prioritizat spații **calde, intime** de interior.";
            case SUNNY_WARM -> "Cu soare și **" + temp + "°C**, am pus accent pe **terase, rooftop și outdoor**.";
            case MILD -> switch (context.getTimeSlot()) {
                case MORNING -> "E dimineață în Cluj (**" + temp + "°C**) — am prioritarizat **cafea de specialitate / brunch**.";
                case LATE_NIGHT -> "E noapte târziu — am ridicat scorul pentru **cocktail, pub și late night**.";
                case EVENING -> "E seară în Cluj (**" + temp + "°C**) — am ținut cont de vibe-uri potrivite serii.";
                default -> null;
            };
        };
    }

    // =========================================================================
    // COMPARE A vs B
    // =========================================================================

    public CompareResponse compareVenues(CompareRequest req) {
        long startNs = System.nanoTime();
        if (req == null || req.getVenueIdA() == null || req.getVenueIdB() == null) {
            throw new IllegalArgumentException("venueIdA și venueIdB sunt obligatorii.");
        }
        if (req.getVenueIdA().equals(req.getVenueIdB())) {
            throw new IllegalArgumentException("Alege două localuri diferite pentru comparație.");
        }
        Venue a = venueRepository.findById(req.getVenueIdA())
                .orElseThrow(() -> new IllegalArgumentException("Localul A nu a fost găsit."));
        Venue b = venueRepository.findById(req.getVenueIdB())
                .orElseThrow(() -> new IllegalArgumentException("Localul B nu a fost găsit."));

        String question = req.getQuestion() != null ? req.getQuestion().trim() : "";
        CompareVenueSide sideA = buildCompareSide(a, question);
        CompareVenueSide sideB = buildCompareSide(b, question);

        CompareResponse local = synthesizeLocalCompare(sideA, sideB, a, b, question);
        CompareResponse gemini = tryGeminiCompare(sideA, sideB, a, b, question);
        CompareResponse out = gemini != null ? gemini : local;

        RagTrace trace = new RagTrace();
        trace.setEngine(gemini != null
                ? ("Gemini Compare (" + lastActiveGeminiModel + ")")
                : "Local Grounded Compare Synthesizer");
        trace.setIntent("VENUE_COMPARE");
        trace.setLlmUsed(gemini != null);
        trace.setIndexedVenues(venueRepository.findAll().size());
        trace.setIndexedReviews(totalIndexedReviews);
        trace.setVocabularySize(idfMap.size());
        trace.setLatencyMs(Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L));
        if (!question.isBlank()) {
            trace.setExtractedKeywords(tokenize(normalize(question)).stream().limit(8).collect(Collectors.toList()));
            trace.setDetectedVibes(extractVibes(normalize(question)));
        }
        out.setTrace(trace);
        out.setSideA(sideA);
        out.setSideB(sideB);
        return out;
    }

    private CompareVenueSide buildCompareSide(Venue v, String question) {
        List<Review> reviews = venueRepository.getReviewsForVenue(v.getId());
        CompareVenueSide side = new CompareVenueSide();
        side.setVenueId(v.getId());
        side.setName(v.getName());
        side.setType(v.getType());
        side.setStreet(v.getStreet());
        side.setRating(Math.round(v.getRating() * 2.0) / 2.0);
        side.setReviewCount(reviews.size());
        side.setImageUrl(v.getImageUrl());
        side.setDominantVibe(v.getDominantVibe() != null ? v.getDominantVibe() : v.getVibe());
        side.setVibeVotes(v.getVibeVotes());
        side.setLat(v.getLat());
        side.setLng(v.getLng());

        Map<String, Integer> votes = v.getVibeVotes() != null ? v.getVibeVotes() : Map.of();
        int totalVotes = votes.values().stream().mapToInt(Integer::intValue).sum();
        List<Map<String, Object>> top = votes.entrySet().stream()
                .sorted((x, y) -> Integer.compare(y.getValue(), x.getValue()))
                .limit(3)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("vibe", e.getKey());
                    m.put("label", VIBE_LABELS.getOrDefault(e.getKey(), e.getKey()));
                    m.put("percent", totalVotes > 0 ? (int) Math.round(e.getValue() * 100.0 / totalVotes) : 0);
                    m.put("votes", e.getValue());
                    return m;
                }).collect(Collectors.toList());
        side.setTopVibes(top);

        long trusted = reviews.stream().filter(Review::isTrusted).count();
        side.setVerifiedPercent(reviews.isEmpty() ? 0 : (int) Math.round(trusted * 100.0 / reviews.size()));

        List<String> qKeywords = tokenize(normalize(question));
        List<String> qVibes = extractVibes(normalize(question));
        List<String> quotes = reviews.stream()
                .sorted((r1, r2) -> {
                    double s1 = reviewRelevanceScore(r1, qKeywords, qVibes);
                    double s2 = reviewRelevanceScore(r2, qKeywords, qVibes);
                    return Double.compare(s2, s1);
                })
                .map(Review::getComment)
                .filter(c -> c != null && !c.isBlank())
                .map(c -> c.length() > 160 ? c.substring(0, 157) + "..." : c)
                .limit(2)
                .collect(Collectors.toList());
        side.setRelevantQuotes(quotes);
        return side;
    }

    private double reviewRelevanceScore(Review r, List<String> keywords, List<String> vibes) {
        double score = 0.0;
        if (r.isTrusted()) score += 0.4;
        score += Math.min(0.3, Math.max(0, r.getUpvotes() - r.getDownvotes()) * 0.03);
        score += r.getCreatedAt() > 0 ? Math.min(0.2, r.getCreatedAt() / 1.0e15) : 0;
        String norm = normalize(r.getComment());
        Set<String> tokens = new HashSet<>(tokenize(norm));
        for (String kw : keywords) {
            if (kw.length() >= 3 && matchesTokenSet(tokens, kw)) score += 0.35;
        }
        for (String vb : vibes) {
            if (vb.equalsIgnoreCase(r.getVibe()) || (r.getVibes() != null && r.getVibes().contains(vb))) score += 0.3;
        }
        return score;
    }

    private CompareResponse synthesizeLocalCompare(CompareVenueSide sideA, CompareVenueSide sideB,
                                                   Venue a, Venue b, String question) {
        List<String> qVibes = extractVibes(normalize(question));
        List<CompareCriteria> criteria = new ArrayList<>();

        criteria.add(buildRatingCriteria(sideA, sideB));
        criteria.add(buildQuestionFitCriteria(a, b, sideA, sideB, qVibes, question));
        criteria.add(buildAtmosphereCriteria(sideA, sideB));
        criteria.add(buildDominantVibeCriteria(sideA, sideB));
        criteria.add(buildVerifiedCriteria(sideA, sideB));

        int winsA = 0, winsB = 0;
        for (CompareCriteria c : criteria) {
            if ("A".equals(c.getWinner())) winsA++;
            else if ("B".equals(c.getWinner())) winsB++;
        }

        List<String> prosA = buildProsFromSide(sideA, a);
        List<String> prosB = buildProsFromSide(sideB, b);

        String winnerName;
        String winnerSide;
        if (winsA > winsB) { winnerName = sideA.getName(); winnerSide = "A"; }
        else if (winsB > winsA) { winnerName = sideB.getName(); winnerSide = "B"; }
        else {
            winnerName = sideA.getRating() >= sideB.getRating() ? sideA.getName() : sideB.getName();
            winnerSide = sideA.getRating() >= sideB.getRating() ? "A" : "B";
        }

        String quoteA = sideA.getRelevantQuotes().isEmpty() ? null : sideA.getRelevantQuotes().get(0);
        String quoteB = sideB.getRelevantQuotes().isEmpty() ? null : sideB.getRelevantQuotes().get(0);

        StringBuilder verdict = new StringBuilder();
        if (!question.isBlank()) {
            verdict.append("Pentru *„").append(question).append("”*, recomand **").append(winnerName).append("**");
        } else {
            verdict.append("Pe ansamblu, **").append(winnerName).append("** iese în față");
        }
        verdict.append(" (").append(winsA).append("-").append(winsB).append(" pe criterii)");
        if (winnerSide.equals("A") && quoteA != null) {
            verdict.append(". Clienții spun: *„").append(quoteA).append("”*");
        } else if (winnerSide.equals("B") && quoteB != null) {
            verdict.append(". Clienții spun: *„").append(quoteB).append("”*");
        }
        verdict.append(".");

        String summary = "**" + sideA.getName() + "** vs **" + sideB.getName() + "**: "
                + "★ " + sideA.getRating() + " (" + sideA.getReviewCount() + " recenzii) vs ★ "
                + sideB.getRating() + " (" + sideB.getReviewCount() + " recenzii). "
                + "Vibe dominant: " + VIBE_LABELS.getOrDefault(sideA.getDominantVibe(), sideA.getDominantVibe())
                + " vs " + VIBE_LABELS.getOrDefault(sideB.getDominantVibe(), sideB.getDominantVibe()) + ".";

        CompareResponse resp = new CompareResponse();
        resp.setSummary(summary);
        resp.setCriteriaBreakdown(criteria);
        resp.setProsA(prosA);
        resp.setProsB(prosB);
        resp.setVerdict(verdict.toString());
        resp.setSource("LOCAL_SYNTHESIZER");
        return resp;
    }

    private CompareCriteria buildRatingCriteria(CompareVenueSide a, CompareVenueSide b) {
        CompareCriteria c = new CompareCriteria();
        c.setCriterion("Raport rating / recenzii");
        c.setScoreA(a.getRating() + Math.min(0.4, a.getReviewCount() * 0.02));
        c.setScoreB(b.getRating() + Math.min(0.4, b.getReviewCount() * 0.02));
        c.setWinner(winnerFromScores(c.getScoreA(), c.getScoreB(), 0.05));
        c.setNote("★ " + a.getRating() + " (" + a.getReviewCount() + ") vs ★ " + b.getRating() + " (" + b.getReviewCount() + ")");
        return c;
    }

    private CompareCriteria buildQuestionFitCriteria(Venue va, Venue vb, CompareVenueSide a, CompareVenueSide b,
                                                     List<String> qVibes, String question) {
        CompareCriteria c = new CompareCriteria();
        c.setCriterion(question.isBlank() ? "Potrivit pentru întrebare" : "Potrivit pentru întrebare");
        double scoreA = computeVibeMatchScore(va, qVibes.isEmpty() ? List.of() : qVibes);
        double scoreB = computeVibeMatchScore(vb, qVibes.isEmpty() ? List.of() : qVibes);
        if (qVibes.isEmpty() && !question.isBlank()) {
            List<String> kws = tokenize(normalize(question));
            scoreA = keywordBlobScore(buildVenueContextBlob(va) + " " + String.join(" ", a.getRelevantQuotes()), kws);
            scoreB = keywordBlobScore(buildVenueContextBlob(vb) + " " + String.join(" ", b.getRelevantQuotes()), kws);
        } else if (qVibes.isEmpty()) {
            scoreA = a.getRating() / 5.0;
            scoreB = b.getRating() / 5.0;
        }
        c.setScoreA(Math.round(scoreA * 1000.0) / 1000.0);
        c.setScoreB(Math.round(scoreB * 1000.0) / 1000.0);
        c.setWinner(winnerFromScores(c.getScoreA(), c.getScoreB(), 0.04));
        c.setNote(qVibes.isEmpty() ? "Match pe cuvinte cheie / rating" : "Match pe vibe-uri: " + String.join(", ", qVibes));
        return c;
    }

    private CompareCriteria buildAtmosphereCriteria(CompareVenueSide a, CompareVenueSide b) {
        CompareCriteria c = new CompareCriteria();
        c.setCriterion("Atmosferă");
        c.setScoreA(a.getTopVibes().isEmpty() ? 0.3 : ((Number) a.getTopVibes().get(0).getOrDefault("percent", 0)).doubleValue() / 100.0);
        c.setScoreB(b.getTopVibes().isEmpty() ? 0.3 : ((Number) b.getTopVibes().get(0).getOrDefault("percent", 0)).doubleValue() / 100.0);
        c.setWinner(winnerFromScores(c.getScoreA(), c.getScoreB(), 0.05));
        c.setNote("Consens comunitate pe vibe-ul principal");
        return c;
    }

    private CompareCriteria buildDominantVibeCriteria(CompareVenueSide a, CompareVenueSide b) {
        CompareCriteria c = new CompareCriteria();
        c.setCriterion("Vibe dominant");
        c.setScoreA(1.0);
        c.setScoreB(1.0);
        c.setWinner("Egal");
        c.setNote(VIBE_LABELS.getOrDefault(a.getDominantVibe(), a.getDominantVibe())
                + " vs " + VIBE_LABELS.getOrDefault(b.getDominantVibe(), b.getDominantVibe()));
        return c;
    }

    private CompareCriteria buildVerifiedCriteria(CompareVenueSide a, CompareVenueSide b) {
        CompareCriteria c = new CompareCriteria();
        c.setCriterion("Bonuri verificate");
        c.setScoreA(a.getVerifiedPercent() / 100.0);
        c.setScoreB(b.getVerifiedPercent() / 100.0);
        c.setWinner(winnerFromScores(c.getScoreA(), c.getScoreB(), 0.02));
        c.setNote(a.getVerifiedPercent() + "% vs " + b.getVerifiedPercent() + "%");
        return c;
    }

    private static String winnerFromScores(double scoreA, double scoreB, double epsilon) {
        if (Math.abs(scoreA - scoreB) <= epsilon) return "Egal";
        return scoreA > scoreB ? "A" : "B";
    }

    private static double keywordBlobScore(String blob, List<String> keywords) {
        if (keywords.isEmpty()) return 0.0;
        int hits = 0;
        for (String kw : keywords) {
            if (kw.length() >= 3 && blob.contains(kw)) hits++;
        }
        return (double) hits / keywords.size();
    }

    private List<String> buildProsFromSide(CompareVenueSide side, Venue v) {
        List<String> pros = new ArrayList<>();
        pros.add("★ " + side.getRating() + " din " + side.getReviewCount() + " recenzii");
        if (side.getDominantVibe() != null) {
            pros.add("Vibe " + VIBE_LABELS.getOrDefault(side.getDominantVibe(), side.getDominantVibe()));
        }
        if (side.getVerifiedPercent() >= 20) {
            pros.add(side.getVerifiedPercent() + "% recenzii cu bon verificat");
        }
        if (side.getStreet() != null && !side.getStreet().isBlank()) {
            pros.add("Locație: " + side.getStreet());
        }
        if (!side.getRelevantQuotes().isEmpty()) {
            pros.add("„" + side.getRelevantQuotes().get(0) + "”");
        }
        return pros.stream().limit(3).collect(Collectors.toList());
    }

    private CompareResponse tryGeminiCompare(CompareVenueSide sideA, CompareVenueSide sideB,
                                             Venue a, Venue b, String question) {
        if (!isGeminiConfigured()) return null;
        try {
            String prompt = "Compară STRICT pe baza datelor de mai jos două localuri din Cluj-Napoca. "
                    + "Răspunde DOAR cu JSON valid (fără markdown) cu cheile: "
                    + "summary (string), criteriaBreakdown (array de {criterion, winner: A|B|Egal, scoreA, scoreB, note}), "
                    + "prosA (array 2-3 string), prosB (array 2-3 string), verdict (string cu recomandare clară și citate reale).\n"
                    + "Întrebare utilizator: " + (question.isBlank() ? "(general)" : question) + "\n"
                    + "LOCAL A: " + objectMapper.writeValueAsString(sideA) + "\n"
                    + "LOCAL B: " + objectMapper.writeValueAsString(sideB) + "\n"
                    + "Nu inventa recenzii. Folosește doar quote-urile din relevantQuotes.";

            String text = callGeminiPlainText(prompt, 0.3, 1400);
            if (text == null || text.isBlank()) return null;
            JsonNode root = objectMapper.readTree(extractJsonObject(text));
            CompareResponse resp = new CompareResponse();
            resp.setSummary(root.path("summary").asText(""));
            resp.setVerdict(root.path("verdict").asText(""));
            resp.setSource("GEMINI");
            List<String> prosA = new ArrayList<>();
            root.path("prosA").forEach(n -> prosA.add(n.asText()));
            List<String> prosB = new ArrayList<>();
            root.path("prosB").forEach(n -> prosB.add(n.asText()));
            resp.setProsA(prosA.isEmpty() ? buildProsFromSide(sideA, a) : prosA);
            resp.setProsB(prosB.isEmpty() ? buildProsFromSide(sideB, b) : prosB);

            List<CompareCriteria> criteria = new ArrayList<>();
            if (root.path("criteriaBreakdown").isArray()) {
                for (JsonNode cn : root.path("criteriaBreakdown")) {
                    CompareCriteria c = new CompareCriteria();
                    c.setCriterion(cn.path("criterion").asText("Criteriu"));
                    c.setWinner(cn.path("winner").asText("Egal"));
                    c.setScoreA(cn.path("scoreA").asDouble(0));
                    c.setScoreB(cn.path("scoreB").asDouble(0));
                    c.setNote(cn.path("note").asText(""));
                    criteria.add(c);
                }
            }
            if (criteria.isEmpty()) {
                return null; // fall back to local structured compare
            }
            resp.setCriteriaBreakdown(criteria);
            if (resp.getSummary().isBlank() || resp.getVerdict().isBlank()) return null;
            return resp;
        } catch (Exception ex) {
            System.err.println("[Cluj Vibe AI] Gemini compare failed: " + ex.getMessage());
            return null;
        }
    }

    // =========================================================================
    // VENUE TL;DR
    // =========================================================================

    public VenueTldrDto getVenueTldr(int venueId) {
        String key = String.valueOf(venueId);
        VenueTldrDto cached = venueTldrCache.get(key);
        if (cached != null) return cached;

        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Localul nu a fost găsit."));
        List<Review> reviews = venueRepository.getReviewsForVenue(venueId);
        List<Review> withText = reviews.stream()
                .filter(r -> r.getComment() != null && r.getComment().trim().length() >= 12)
                .collect(Collectors.toList());

        VenueTldrDto dto = new VenueTldrDto();
        dto.setVenueId(venueId);
        dto.setVenueName(venue.getName());

        if (withText.size() < 2) {
            dto.setStatus("INSUFFICIENT_DATA");
            dto.setSummary("Prea puține recenzii detaliate pentru un rezumat.");
            dto.setPros(List.of());
            dto.setCons(List.of());
            dto.setBestFor(List.of());
            dto.setSource("LOCAL_SYNTHESIZER");
            dto.setReviewCountUsed(withText.size());
            venueTldrCache.put(key, dto);
            return dto;
        }

        List<Review> prioritized = withText.stream()
                .sorted((r1, r2) -> {
                    double s1 = (r1.isTrusted() ? 2.0 : 0) + (r1.getUpvotes() - r1.getDownvotes()) + r1.getRating() * 0.1;
                    double s2 = (r2.isTrusted() ? 2.0 : 0) + (r2.getUpvotes() - r2.getDownvotes()) + r2.getRating() * 0.1;
                    int cmp = Double.compare(s2, s1);
                    if (cmp != 0) return cmp;
                    return Long.compare(r2.getCreatedAt(), r1.getCreatedAt());
                })
                .limit(15)
                .collect(Collectors.toList());

        VenueTldrDto gemini = tryGeminiTldr(venue, prioritized);
        VenueTldrDto result = gemini != null ? gemini : synthesizeLocalTldr(venue, prioritized);
        venueTldrCache.put(key, result);
        return result;
    }

    private VenueTldrDto synthesizeLocalTldr(Venue venue, List<Review> reviews) {
        VenueTldrDto dto = new VenueTldrDto();
        dto.setVenueId(venue.getId());
        dto.setVenueName(venue.getName());
        dto.setStatus("READY");
        dto.setSource("LOCAL_SYNTHESIZER");
        dto.setReviewCountUsed(reviews.size());

        List<String> pros = new ArrayList<>();
        List<Review> positive = reviews.stream().filter(r -> r.getRating() >= 4.0).collect(Collectors.toList());
        for (Review r : positive) {
            if (pros.size() >= 3) break;
            String snippet = shortenSentence(r.getComment());
            if (snippet != null && pros.stream().noneMatch(p -> normalize(p).contains(normalize(snippet).substring(0, Math.min(20, normalize(snippet).length()))))) {
                pros.add(snippet);
            }
        }
        Map<String, Integer> votes = venue.getVibeVotes() != null ? venue.getVibeVotes() : Map.of();
        int totalVotes = votes.values().stream().mapToInt(Integer::intValue).sum();
        votes.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(2)
                .forEach(e -> {
                    if (pros.size() < 3 && totalVotes > 0) {
                        int pct = (int) Math.round(e.getValue() * 100.0 / totalVotes);
                        pros.add(VIBE_LABELS.getOrDefault(e.getKey(), e.getKey()) + " (" + pct + "% voturi)");
                    }
                });
        if (pros.isEmpty()) {
            pros.add("Rating mediu ★ " + (Math.round(venue.getRating() * 2.0) / 2.0));
        }
        dto.setPros(pros.stream().limit(3).collect(Collectors.toList()));

        List<String> cons = new ArrayList<>();
        Set<String> negativeSignals = Set.of(
                "scump", "agalagios", "galagios", "zgomot", "incet", "lent", "rece", "aglomerat",
                "mic", "inghesuit", "dezamagit", "slab", "prost", "wait", "slow", "noisy", "expensive", "cold"
        );
        for (Review r : reviews) {
            if (cons.size() >= 2) break;
            boolean lowRating = r.getRating() <= 3.0;
            String norm = normalize(r.getComment());
            boolean negPhrase = negativeSignals.stream().anyMatch(norm::contains);
            if (lowRating || negPhrase) {
                String sn = shortenSentence(r.getComment());
                if (sn != null) cons.add(sn);
            }
        }
        dto.setCons(cons);

        List<String> bestFor = new ArrayList<>();
        votes.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(2)
                .forEach(e -> bestFor.add(bestForLabel(e.getKey())));
        if ("cafe".equalsIgnoreCase(venue.getType()) && bestFor.stream().noneMatch(x -> x.toLowerCase(Locale.ROOT).contains("cafe"))) {
            bestFor.add("Cafea & remote work");
        } else if ("restaurant".equalsIgnoreCase(venue.getType()) && bestFor.size() < 3) {
            bestFor.add("Masă în oraș");
        }
        dto.setBestFor(bestFor.stream().distinct().limit(3).collect(Collectors.toList()));

        String vibeLabel = VIBE_LABELS.getOrDefault(
                venue.getDominantVibe() != null ? venue.getDominantVibe() : "chill",
                venue.getDominantVibe() != null ? venue.getDominantVibe() : "chill");
        dto.setSummary(venue.getName() + " e un " + ("cafe".equalsIgnoreCase(venue.getType()) ? "cafenea" : "restaurant")
                + " cu vibe " + vibeLabel + " (★ " + (Math.round(venue.getRating() * 2.0) / 2.0)
                + ", " + reviews.size() + " recenzii analizate).");
        return dto;
    }

    private VenueTldrDto tryGeminiTldr(Venue venue, List<Review> reviews) {
        if (!isGeminiConfigured()) return null;
        try {
            ArrayNode revArr = objectMapper.createArrayNode();
            for (Review r : reviews) {
                ObjectNode n = revArr.addObject();
                n.put("rating", r.getRating());
                n.put("trusted", r.isTrusted());
                n.put("upvotes", r.getUpvotes());
                n.put("vibe", r.getVibe() != null ? r.getVibe() : "");
                n.put("comment", r.getComment());
            }
            String prompt = "Ești un sintetizator grounded. Pe baza EXCLUSIV a recenziilor JSON de mai jos pentru localul \""
                    + venue.getName() + "\" (" + venue.getType() + ", vibe=" + venue.getDominantVibe()
                    + "), returnează DOAR JSON valid cu: status=\"READY\", summary (1-2 fraze), "
                    + "pros (2-3), cons (0-2, GOALE dacă toate recenziile sunt pozitive — nu inventa defecte!), "
                    + "bestFor (2-3 tag-uri scurte). Ancorează-te doar în textul dat.\nRecenzii:\n"
                    + objectMapper.writeValueAsString(revArr);

            String text = callGeminiPlainText(prompt, 0.2, 900);
            if (text == null || text.isBlank()) return null;
            JsonNode root = objectMapper.readTree(extractJsonObject(text));
            VenueTldrDto dto = new VenueTldrDto();
            dto.setVenueId(venue.getId());
            dto.setVenueName(venue.getName());
            dto.setStatus("READY");
            dto.setSource("GEMINI");
            dto.setReviewCountUsed(reviews.size());
            dto.setSummary(root.path("summary").asText(""));
            List<String> pros = new ArrayList<>();
            root.path("pros").forEach(n -> pros.add(n.asText()));
            List<String> cons = new ArrayList<>();
            root.path("cons").forEach(n -> {
                String c = n.asText("");
                if (!c.isBlank()) cons.add(c);
            });
            List<String> bestFor = new ArrayList<>();
            root.path("bestFor").forEach(n -> bestFor.add(n.asText()));
            dto.setPros(pros);
            dto.setCons(cons);
            dto.setBestFor(bestFor);
            if (dto.getSummary().isBlank() || dto.getPros().isEmpty()) return null;
            return dto;
        } catch (Exception ex) {
            System.err.println("[Cluj Vibe AI] Gemini TL;DR failed: " + ex.getMessage());
            return null;
        }
    }

    private static String bestForLabel(String vibeKey) {
        if (vibeKey == null) return "Ieșire în oraș";
        return switch (vibeKey.toLowerCase(Locale.ROOT)) {
            case "study", "business" -> "Deep work";
            case "specialty" -> "Cafea de specialitate";
            case "romantic" -> "Date romantic";
            case "terrace", "rooftop" -> "Terasă / aer liber";
            case "party", "cocktail", "lively" -> "Ieșit cu gașca";
            case "family" -> "Familie";
            case "cozy", "chill", "peaceful" -> "Relaxare cozy";
            case "traditional" -> "Masă tradițională";
            default -> VIBE_LABELS.getOrDefault(vibeKey, vibeKey);
        };
    }

    private static String shortenSentence(String comment) {
        if (comment == null) return null;
        String c = comment.trim().replaceAll("\\s+", " ");
        if (c.length() < 8) return null;
        if (c.length() > 110) c = c.substring(0, 107) + "...";
        return c;
    }

    private String callGeminiPlainText(String userPrompt, double temperature, int maxTokens) {
        if (!isGeminiConfigured()) return null;
        LinkedHashSet<String> models = new LinkedHashSet<>();
        if (geminiModel != null && !geminiModel.isBlank()) models.add(geminiModel.trim());
        models.add("gemini-3.5-flash-lite");
        models.add("gemini-3-flash-preview");

        for (String model : models) {
            try {
                ObjectNode body = objectMapper.createObjectNode();
                ArrayNode contents = body.putArray("contents");
                ObjectNode user = contents.addObject();
                user.put("role", "user");
                user.putArray("parts").addObject().put("text", userPrompt);
                ObjectNode genCfg = body.putObject("generationConfig");
                genCfg.put("temperature", temperature);
                genCfg.put("maxOutputTokens", maxTokens);

                HttpRequest httpReq = HttpRequest.newBuilder()
                        .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/"
                                + model + ":generateContent"))
                        .header("Content-Type", "application/json")
                        .header("x-goog-api-key", geminiApiKey)
                        .timeout(Duration.ofSeconds(18))
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                        .build();

                HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    JsonNode root = objectMapper.readTree(resp.body());
                    String text = extractVisibleText(root.path("candidates").path(0).path("content").path("parts"));
                    if (!text.isBlank()) {
                        this.lastActiveGeminiModel = model;
                        return text;
                    }
                }
            } catch (Exception ex) {
                System.err.println("[Cluj Vibe AI] Gemini plain call (" + model + "): " + ex.getMessage());
            }
        }
        return null;
    }

    private static String extractJsonObject(String raw) {
        String t = raw.trim();
        if (t.startsWith("```")) {
            int firstNl = t.indexOf('\n');
            int lastFence = t.lastIndexOf("```");
            if (firstNl >= 0 && lastFence > firstNl) {
                t = t.substring(firstNl + 1, lastFence).trim();
            }
        }
        int start = t.indexOf('{');
        int end = t.lastIndexOf('}');
        if (start >= 0 && end > start) {
            return t.substring(start, end + 1);
        }
        return t;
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
        final double contextBoost;

        ScoredVenue(Venue venue, double totalScore, double cosineScore, double vibeScore,
                    double reviewScore, QuoteMatch bestQuote, boolean hasTrusted, int reviewCount) {
            this(venue, totalScore, cosineScore, vibeScore, reviewScore, bestQuote, hasTrusted, reviewCount, 0.0);
        }

        ScoredVenue(Venue venue, double totalScore, double cosineScore, double vibeScore,
                    double reviewScore, QuoteMatch bestQuote, boolean hasTrusted, int reviewCount,
                    double contextBoost) {
            this.venue = venue;
            this.totalScore = totalScore;
            this.cosineScore = cosineScore;
            this.vibeScore = vibeScore;
            this.reviewScore = reviewScore;
            this.bestQuote = bestQuote;
            this.hasTrusted = hasTrusted;
            this.reviewCount = reviewCount;
            this.contextBoost = contextBoost;
        }
    }
}
