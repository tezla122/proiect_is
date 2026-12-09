package com.mapapp.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class RagModels {

    public static class ChatTurn {
        private String role; // "user" | "assistant"
        private String text;
        private List<Integer> recommendedVenueIds;
        private List<String> detectedVibes;
        private String detectedType;

        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
        public List<Integer> getRecommendedVenueIds() { return recommendedVenueIds; }
        public void setRecommendedVenueIds(List<Integer> recommendedVenueIds) { this.recommendedVenueIds = recommendedVenueIds; }
        public List<String> getDetectedVibes() { return detectedVibes; }
        public void setDetectedVibes(List<String> detectedVibes) { this.detectedVibes = detectedVibes; }
        public String getDetectedType() { return detectedType; }
        public void setDetectedType(String detectedType) { this.detectedType = detectedType; }
    }

    public static class RagQueryRequest {
        private String query;
        private Integer topK;
        private List<String> activeVibes;
        private List<ChatTurn> history;

        public String getQuery() { return query; }
        public void setQuery(String query) { this.query = query; }
        public Integer getTopK() { return topK; }
        public void setTopK(Integer topK) { this.topK = topK; }
        public List<String> getActiveVibes() { return activeVibes; }
        public void setActiveVibes(List<String> activeVibes) { this.activeVibes = activeVibes; }
        public List<ChatTurn> getHistory() { return history; }
        public void setHistory(List<ChatTurn> history) { this.history = history; }
    }

    public static class RagRecommendation {
        private int venueId;
        private String name;
        private String type;
        private String street;
        private String cuisine;
        private double rating;
        private double lat;
        private double lng;
        private String imageUrl;
        private String dominantVibe;
        private Map<String, Integer> vibeVotes;
        private int matchPercent;
        private double cosineScore;
        private double vibeScore;
        private double reviewScore;
        private List<String> matchedReasons = new ArrayList<>();
        private String highlightedQuote;
        private String highlightedAuthor;
        private boolean highlightedTrusted;
        private int reviewCount;

        public int getVenueId() { return venueId; }
        public void setVenueId(int venueId) { this.venueId = venueId; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getType() { return type; }
        public void setType(String type) { this.type = type; }
        public String getStreet() { return street; }
        public void setStreet(String street) { this.street = street; }
        public String getCuisine() { return cuisine; }
        public void setCuisine(String cuisine) { this.cuisine = cuisine; }
        public double getRating() { return rating; }
        public void setRating(double rating) { this.rating = rating; }
        public double getLat() { return lat; }
        public void setLat(double lat) { this.lat = lat; }
        public double getLng() { return lng; }
        public void setLng(double lng) { this.lng = lng; }
        public String getImageUrl() { return imageUrl; }
        public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
        public String getDominantVibe() { return dominantVibe; }
        public void setDominantVibe(String dominantVibe) { this.dominantVibe = dominantVibe; }
        public Map<String, Integer> getVibeVotes() { return vibeVotes; }
        public void setVibeVotes(Map<String, Integer> vibeVotes) { this.vibeVotes = vibeVotes; }
        public int getMatchPercent() { return matchPercent; }
        public void setMatchPercent(int matchPercent) { this.matchPercent = matchPercent; }
        public double getCosineScore() { return cosineScore; }
        public void setCosineScore(double cosineScore) { this.cosineScore = cosineScore; }
        public double getVibeScore() { return vibeScore; }
        public void setVibeScore(double vibeScore) { this.vibeScore = vibeScore; }
        public double getReviewScore() { return reviewScore; }
        public void setReviewScore(double reviewScore) { this.reviewScore = reviewScore; }
        public List<String> getMatchedReasons() { return matchedReasons; }
        public void setMatchedReasons(List<String> matchedReasons) { this.matchedReasons = matchedReasons; }
        public String getHighlightedQuote() { return highlightedQuote; }
        public void setHighlightedQuote(String highlightedQuote) { this.highlightedQuote = highlightedQuote; }
        public String getHighlightedAuthor() { return highlightedAuthor; }
        public void setHighlightedAuthor(String highlightedAuthor) { this.highlightedAuthor = highlightedAuthor; }
        public boolean isHighlightedTrusted() { return highlightedTrusted; }
        public void setHighlightedTrusted(boolean highlightedTrusted) { this.highlightedTrusted = highlightedTrusted; }
        public int getReviewCount() { return reviewCount; }
        public void setReviewCount(int reviewCount) { this.reviewCount = reviewCount; }
    }

    public static class RagTrace {
        private String engine;
        private String intent;
        private boolean llmUsed;
        private int indexedVenues;
        private int indexedReviews;
        private int vocabularySize;
        private long latencyMs;
        private List<String> detectedVibes = new ArrayList<>();
        private String detectedType;
        private Double detectedMinRating;
        private boolean trustedOnly;
        private List<String> extractedKeywords = new ArrayList<>();

        public String getEngine() { return engine; }
        public void setEngine(String engine) { this.engine = engine; }
        public String getIntent() { return intent; }
        public void setIntent(String intent) { this.intent = intent; }
        public boolean isLlmUsed() { return llmUsed; }
        public void setLlmUsed(boolean llmUsed) { this.llmUsed = llmUsed; }
        public int getIndexedVenues() { return indexedVenues; }
        public void setIndexedVenues(int indexedVenues) { this.indexedVenues = indexedVenues; }
        public int getIndexedReviews() { return indexedReviews; }
        public void setIndexedReviews(int indexedReviews) { this.indexedReviews = indexedReviews; }
        public int getVocabularySize() { return vocabularySize; }
        public void setVocabularySize(int vocabularySize) { this.vocabularySize = vocabularySize; }
        public long getLatencyMs() { return latencyMs; }
        public void setLatencyMs(long latencyMs) { this.latencyMs = latencyMs; }
        public List<String> getDetectedVibes() { return detectedVibes; }
        public void setDetectedVibes(List<String> detectedVibes) { this.detectedVibes = detectedVibes; }
        public String getDetectedType() { return detectedType; }
        public void setDetectedType(String detectedType) { this.detectedType = detectedType; }
        public Double getDetectedMinRating() { return detectedMinRating; }
        public void setDetectedMinRating(Double detectedMinRating) { this.detectedMinRating = detectedMinRating; }
        public boolean isTrustedOnly() { return trustedOnly; }
        public void setTrustedOnly(boolean trustedOnly) { this.trustedOnly = trustedOnly; }
        public List<String> getExtractedKeywords() { return extractedKeywords; }
        public void setExtractedKeywords(List<String> extractedKeywords) { this.extractedKeywords = extractedKeywords; }
    }

    public static class RagChatResponse {
        private String answer;
        private List<RagRecommendation> recommendations = new ArrayList<>();
        private RagTrace trace;
        private List<String> suggestedFollowUps = new ArrayList<>();

        public String getAnswer() { return answer; }
        public void setAnswer(String answer) { this.answer = answer; }
        public List<RagRecommendation> getRecommendations() { return recommendations; }
        public void setRecommendations(List<RagRecommendation> recommendations) { this.recommendations = recommendations; }
        public RagTrace getTrace() { return trace; }
        public void setTrace(RagTrace trace) { this.trace = trace; }
        public List<String> getSuggestedFollowUps() { return suggestedFollowUps; }
        public void setSuggestedFollowUps(List<String> suggestedFollowUps) { this.suggestedFollowUps = suggestedFollowUps; }
    }
}
