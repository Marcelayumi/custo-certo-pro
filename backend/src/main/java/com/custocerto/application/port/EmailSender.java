package com.custocerto.application.port;

public interface EmailSender {

    void sendPasswordResetEmail(String toEmail, String resetLink);
}
