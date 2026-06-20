"""One-time TOTP enrollment helper.

Run:  python -m app.auth.totp_setup

Prints a fresh base32 secret and an ASCII QR code. Scan the QR with Microsoft
or Google Authenticator, then paste the secret into ADMIN_TOTP_SECRET in .env.
If ADMIN_TOTP_SECRET is already set, it re-renders the QR for that secret
instead of generating a new one.
"""
from __future__ import annotations

import pyotp
import qrcode

from app.config import settings


def main() -> None:
    secret = settings.admin_totp_secret or pyotp.random_base32()
    email = settings.admin_email

    uri = pyotp.totp.TOTP(secret).provisioning_uri(name=email, issuer_name="ch-varun.xyz Admin")

    print("\n=== Portfolio Admin — Authenticator Enrollment ===\n")
    print(f"Account : {email}")
    print(f"Secret  : {secret}")
    print("\nScan this QR with Microsoft / Google Authenticator:\n")

    qr = qrcode.QRCode(border=1)
    qr.add_data(uri)
    qr.make()
    qr.print_ascii(invert=True)

    print("\nThen set in your .env:")
    print(f"  ADMIN_TOTP_SECRET={secret}\n")


if __name__ == "__main__":
    main()
