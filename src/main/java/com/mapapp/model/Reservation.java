package com.mapapp.model;

public class Reservation {
    private String id;
    private int venueId;
    private String venueName;
    private String userId;
    private String guestName;
    private String guestEmail;
    private String guestPhone;
    private String date;
    private String time;
    private int partySize;
    private String seatingArea;
    private String specialRequests;
    private String paymentType;    // FREE_RESERVATION, DEPOSIT_PAID
    private double depositAmount;
    private String cardLast4;
    private String cardBrand;
    private String status;         // CONFIRMED, CANCELLED
    private String createdAt;

    public Reservation() {
    }

    public Reservation(String id, int venueId, String venueName, String userId, String guestName, String guestEmail, String guestPhone, String date, String time, int partySize, String seatingArea, String specialRequests, String paymentType, double depositAmount, String cardLast4, String cardBrand, String status, String createdAt) {
        this.id = id;
        this.venueId = venueId;
        this.venueName = venueName;
        this.userId = userId;
        this.guestName = guestName;
        this.guestEmail = guestEmail;
        this.guestPhone = guestPhone;
        this.date = date;
        this.time = time;
        this.partySize = partySize;
        this.seatingArea = seatingArea;
        this.specialRequests = specialRequests;
        this.paymentType = paymentType;
        this.depositAmount = depositAmount;
        this.cardLast4 = cardLast4;
        this.cardBrand = cardBrand;
        this.status = status;
        this.createdAt = createdAt;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public int getVenueId() {
        return venueId;
    }

    public void setVenueId(int venueId) {
        this.venueId = venueId;
    }

    public String getVenueName() {
        return venueName;
    }

    public void setVenueName(String venueName) {
        this.venueName = venueName;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getGuestName() {
        return guestName;
    }

    public void setGuestName(String guestName) {
        this.guestName = guestName;
    }

    public String getGuestEmail() {
        return guestEmail;
    }

    public void setGuestEmail(String guestEmail) {
        this.guestEmail = guestEmail;
    }

    public String getGuestPhone() {
        return guestPhone;
    }

    public void setGuestPhone(String guestPhone) {
        this.guestPhone = guestPhone;
    }

    public String getDate() {
        return date;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public String getTime() {
        return time;
    }

    public void setTime(String time) {
        this.time = time;
    }

    public int getPartySize() {
        return partySize;
    }

    public void setPartySize(int partySize) {
        this.partySize = partySize;
    }

    public String getSeatingArea() {
        return seatingArea;
    }

    public void setSeatingArea(String seatingArea) {
        this.seatingArea = seatingArea;
    }

    public String getSpecialRequests() {
        return specialRequests;
    }

    public void setSpecialRequests(String specialRequests) {
        this.specialRequests = specialRequests;
    }

    public String getPaymentType() {
        return paymentType;
    }

    public void setPaymentType(String paymentType) {
        this.paymentType = paymentType;
    }

    public double getDepositAmount() {
        return depositAmount;
    }

    public void setDepositAmount(double depositAmount) {
        this.depositAmount = depositAmount;
    }

    public String getCardLast4() {
        return cardLast4;
    }

    public void setCardLast4(String cardLast4) {
        this.cardLast4 = cardLast4;
    }

    public String getCardBrand() {
        return cardBrand;
    }

    public void setCardBrand(String cardBrand) {
        this.cardBrand = cardBrand;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }
}
