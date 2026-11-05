package com.mapapp.util;

public class LuhnValidator {

    /**
     * Validates a credit card number using the Luhn checksum algorithm (Mod 10).
     * 1. Remove all spaces and non-digit characters.
     * 2. Starting from the right (excluding check digit or reversing), double every second digit.
     * 3. If doubling results in a number > 9, subtract 9 (equivalent to summing the digits).
     * 4. Sum all digits.
     * 5. If total % 10 == 0, the number is valid.
     */
    public static boolean isValid(String cardNumber) {
        if (cardNumber == null) {
            return false;
        }

        String digitsOnly = cardNumber.replaceAll("\\D", "");
        if (digitsOnly.length() < 13 || digitsOnly.length() > 19) {
            return false;
        }

        int sum = 0;
        boolean alternate = false;

        for (int i = digitsOnly.length() - 1; i >= 0; i--) {
            int n = digitsOnly.charAt(i) - '0';
            if (alternate) {
                n *= 2;
                if (n > 9) {
                    n -= 9;
                }
            }
            sum += n;
            alternate = !alternate;
        }

        return (sum % 10 == 0);
    }

    /**
     * Detects the card brand based on BIN / IIN ranges.
     */
    public static String getCardBrand(String cardNumber) {
        if (cardNumber == null) return "Unknown";
        String clean = cardNumber.replaceAll("\\D", "");

        if (clean.startsWith("4")) {
            return "Visa";
        } else if (clean.matches("^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720).*")) {
            return "Mastercard";
        } else if (clean.matches("^(34|37).*")) {
            return "American Express";
        } else if (clean.matches("^(6011|65|64[4-9]).*")) {
            return "Discover";
        } else {
            return "Card";
        }
    }
}
