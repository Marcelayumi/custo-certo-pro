package com.custocerto.infrastructure.email;

import com.custocerto.application.port.EmailSender;
import com.custocerto.config.MailProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(prefix = "custocerto.mail", name = "smtp-enabled", havingValue = "true")
public class SmtpEmailSender implements EmailSender {

    private final JavaMailSender mailSender;
    private final MailProperties mailProperties;

    public SmtpEmailSender(JavaMailSender mailSender, MailProperties mailProperties) {
        this.mailSender = mailSender;
        this.mailProperties = mailProperties;
    }

    @Override
    public void sendPasswordResetEmail(String toEmail, String resetLink) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setFrom(mailProperties.from());
        message.setSubject("Redefinição de senha — CustoCerto");
        message.setText(
                "Olá,\n\n"
                        + "Recebemos uma solicitação para redefinir sua senha no CustoCerto.\n\n"
                        + "Acesse o link abaixo para criar uma nova senha (válido por tempo limitado):\n"
                        + resetLink
                        + "\n\n"
                        + "Se você não solicitou esta alteração, ignore este e-mail.\n\n"
                        + "Equipe CustoCerto"
        );
        mailSender.send(message);
    }
}
