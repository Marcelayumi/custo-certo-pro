package com.custocerto.infrastructure.email;

import com.custocerto.application.port.EmailSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(prefix = "custocerto.mail", name = "smtp-enabled", havingValue = "false", matchIfMissing = true)
public class LoggingEmailSender implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(LoggingEmailSender.class);

    @Override
    public void sendPasswordResetEmail(String toEmail, String resetLink) {
        log.info(
                System.lineSeparator()
                        + "====================================================={}"
                        + "[DEV] RECUPERAÇÃO DE SENHA{}"
                        + "Destinatário: {}{}"
                        + "Link:{}"
                        + "{}{}"
                        + "=====================================================",
                System.lineSeparator(),
                System.lineSeparator(),
                toEmail,
                System.lineSeparator(),
                System.lineSeparator(),
                resetLink,
                System.lineSeparator()
        );
    }
}
