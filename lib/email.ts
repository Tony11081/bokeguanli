import nodemailer from "nodemailer";

type SendEmailParams = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

function getTransport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  const port = SMTP_PORT ? Number(SMTP_PORT) : 587;

  if (!SMTP_HOST || !SMTP_FROM || (!SMTP_USER && process.env.NODE_ENV === "production")) {
    throw new Error("SMTP configuration is missing");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST ?? "localhost",
    port,
    secure: port === 465,
    auth: SMTP_USER
      ? {
          user: SMTP_USER,
          pass: SMTP_PASS,
        }
      : undefined,
  });
}

export async function sendEmail({ to, subject, html, text }: SendEmailParams) {
  const { SMTP_FROM, SUPPORT_EMAIL } = process.env;
  const transporter = getTransport();
  const mailOptions = {
    from: SMTP_FROM,
    to,
    subject,
    html,
    text,
    replyTo: SUPPORT_EMAIL || undefined,
  };

  if (process.env.NODE_ENV !== "production" && !process.env.SMTP_HOST) {
    console.log("[email:log]", { to, subject, html });
    return;
  }

  await transporter.sendMail(mailOptions);
}
