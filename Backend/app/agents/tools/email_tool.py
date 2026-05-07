import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

SMTP_HOST = "smtp.gmail.com"
SMTP_PORT = 587
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "")
SENDER_PASSWORD = os.environ.get("SENDER_APP_PASSWORD", "")
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "")


def _user_html(name: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Thanks for reaching out</title>
</head>
<body style="margin:0;padding:0;background-color:#0d0d0d;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0d0d0d;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background-color:#141414;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%);padding:40px 48px;text-align:center;">
              <p style="margin:0;font-size:13px;letter-spacing:3px;text-transform:uppercase;color:#7c8db5;">Varun Chaduvula</p>
              <h1 style="margin:12px 0 0;font-size:28px;font-weight:700;color:#ffffff;">Thanks for reaching out ✦</h1>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:40px 48px;">
              <p style="margin:0 0 20px;font-size:16px;line-height:1.7;color:#c9d1d9;">
                Hey <strong style="color:#ffffff;">{name}</strong>,
              </p>
              <p style="margin:0 0 20px;font-size:16px;line-height:1.7;color:#c9d1d9;">
                I've received your message and I'm glad you took the time to connect. I'll get back to you within <strong style="color:#58a6ff;">24 hours</strong>.
              </p>
              <p style="margin:0 0 32px;font-size:16px;line-height:1.7;color:#c9d1d9;">
                In the meantime, feel free to explore my work or connect with me on socials below.
              </p>
              <!-- CTA -->
              <table cellpadding="0" cellspacing="0" style="margin:0 auto 32px;">
                <tr>
                  <td style="border-radius:8px;background:linear-gradient(135deg,#0f3460,#1a1a6e);">
                    <a href="https://ch-varun.xyz" style="display:inline-block;padding:14px 36px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;letter-spacing:0.5px;">
                      Visit ch-varun.xyz →
                    </a>
                  </td>
                </tr>
              </table>
              <hr style="border:none;border-top:1px solid #2a2a2a;margin:0 0 28px;" />
              <p style="margin:0;font-size:14px;color:#8b949e;line-height:1.6;">
                Best,<br />
                <strong style="color:#c9d1d9;">Varun Chaduvula</strong>
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 48px;background-color:#0d0d0d;border-top:1px solid #2a2a2a;text-align:center;">
              <p style="margin:0;font-size:12px;color:#484f58;">
                You're receiving this because you submitted a contact form at ch-varun.xyz
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def _admin_text(name: str, user_email: str, message: str) -> str:
    return (
        f"New contact form submission\n"
        f"{'=' * 40}\n"
        f"Name   : {name}\n"
        f"Email  : {user_email}\n"
        f"Message:\n{message}\n"
        f"{'=' * 40}\n"
    )


def send_email(name: str, user_email: str, message: str) -> dict:
    """
    Send two emails via Gmail SMTP:
      1. HTML thank-you to the user.
      2. Plain-text notification with user details to the admin.

    Requires env vars: SENDER_EMAIL, SENDER_APP_PASSWORD, ADMIN_EMAIL.
    """
    if not all([SENDER_EMAIL, SENDER_PASSWORD, ADMIN_EMAIL]):
        return {"status": "error", "detail": "Missing email credentials in environment."}

    # --- build user email ---
    user_msg = MIMEMultipart("alternative")
    user_msg["Subject"] = "Thanks for reaching out — I'll be in touch soon!"
    user_msg["From"] = f"Varun Chaduvula <{SENDER_EMAIL}>"
    user_msg["To"] = user_email
    user_msg.attach(MIMEText(_user_html(name), "html"))

    # --- build admin email ---
    admin_msg = MIMEMultipart()
    admin_msg["Subject"] = f"[ch-varun.xyz] New message from {name} <{user_email}>"
    admin_msg["From"] = SENDER_EMAIL
    admin_msg["To"] = ADMIN_EMAIL
    admin_msg.attach(MIMEText(_admin_text(name, user_email, message), "plain"))

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(SENDER_EMAIL, SENDER_PASSWORD)
            server.sendmail(SENDER_EMAIL, [user_email], user_msg.as_string())
            server.sendmail(SENDER_EMAIL, [ADMIN_EMAIL], admin_msg.as_string())
        return {"status": "success"}
    except smtplib.SMTPException as exc:
        return {"status": "error", "detail": str(exc)}
