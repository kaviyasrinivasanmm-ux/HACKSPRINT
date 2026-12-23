from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_extract_entities_positive_and_negative():
    res = client.post(
        "/v1/entities/extract",
        json={
            "case_id": "HS-TEST-1",
            "description": "Caller +919988776655 sent http://secure-bank-verify.xyz/login and UPI kycverify@okaxis from 192.168.1.10 (invalid IP 999.999.1.1).",
            "suspect": {},
            "evidence_texts": [],
        },
    )
    assert res.status_code == 200
    entities = res.json()["entities"]
    types = {e["type"] for e in entities}
    assert "phone" in types
    assert "url" in types
    assert "upi" in types
    assert "ip" in types
    ips = [e["normalizedValue"] for e in entities if e["type"] == "ip"]
    assert "192.168.1.10" in ips
    assert "999.999.1.1" not in ips


def test_content_analyze_suspicious_and_safe():
    sus = client.post(
        "/v1/content/analyze",
        json={"inputType": "url", "url": "http://secure-bank-verify.xyz/login"},
    )
    assert sus.status_code == 200
    assert sus.json()["recommendation"] == "suspicious"

    phishstorm_like = client.post(
        "/v1/content/analyze",
        json={"inputType": "url", "url": "http://nobell.it/70ffb52d079109dca5664cce6f317373782/login.SkyPe.com/en/cgi-bin/verification/login/index.php"},
    )
    assert phishstorm_like.status_code == 200
    assert phishstorm_like.json()["recommendation"] == "suspicious"
    assert any(i["id"] == "ind-phishstorm-ml" for i in phishstorm_like.json()["indicators"])

    safe = client.post(
        "/v1/content/analyze",
        json={"inputType": "url", "url": "https://en.wikipedia.org/wiki/Dead_Space_(video_game)"},
    )
    assert safe.status_code == 200
    assert safe.json()["recommendation"] == "safe"


def test_email_analyze_endpoint():
    phish = client.post(
        "/v1/content/analyze",
        json={
            "inputType": "email",
            "sender": "support@paytm-security-alert.top",
            "subject": "URGENT: Account suspended! Verify your password immediately",
            "text": "Dear valued customer, click here http://192.168.1.50/verify to confirm your bank account and OTP within 24 hours.",
        },
    )
    assert phish.status_code == 200
    p_data = phish.json()
    assert p_data["modelPrediction"] in {"Phishing", "Legitimate"}
    assert p_data["recommendation"] == "suspicious"
    assert any(i["id"].startswith("ind-email-") for i in p_data["indicators"])

    legit = client.post(
        "/v1/content/analyze",
        json={
            "inputType": "email",
            "sender": "colleague@company.org",
            "subject": "Re: Weekly project sync notes",
            "text": "Hi team, attached are the meeting notes from Tuesday. Let me know if you have any questions before Friday.",
        },
    )
    assert legit.status_code == 200
    l_data = legit.json()
    assert l_data["modelPrediction"] in {"Phishing", "Legitimate"}
    assert any(i["id"].startswith("ind-email-") for i in l_data["indicators"])


def test_sms_whatsapp_analyze_endpoint():
    scam = client.post(
        "/v1/content/analyze",
        json={
            "inputType": "sms",
            "channel": "whatsapp",
            "text": "Hi! Work from home liking videos and earn Rs 4000 daily via UPI. Pay Rs 499 fee to start.",
        },
    )
    assert scam.status_code == 200
    s_data = scam.json()
    assert s_data["modelPrediction"] == "Suspicious"
    assert s_data["recommendation"] == "suspicious"
    assert any(i["id"] == "ind-message-ml" for i in s_data["indicators"])

    safe = client.post(
        "/v1/content/analyze",
        json={
            "inputType": "sms",
            "channel": "whatsapp",
            "text": "Hey, are we still meeting at the library at 4 PM for our project discussion?",
        },
    )
    assert safe.status_code == 200
    l_data = safe.json()
    assert l_data["modelPrediction"] == "Safe"
    assert l_data["recommendation"] == "safe"


def test_image_classifier_and_upload_validation():
    from app.services.image_service import extract_context_indicators, predict_image_text_scam

    # Context-aware check: genuine OTP & genuine payment receipt must remain Safe
    benign_otp = "Your OTP for SBI netbanking login is 482910. Valid for 5 minutes. Do NOT share this OTP with anyone."
    lbl, prob, _, _ = predict_image_text_scam(benign_otp)
    inds, rule_score, _ = extract_context_indicators(benign_otp)
    assert lbl == "Safe"
    assert rule_score == 0

    benign_pay = "Payment of Rs. 450.00 to Swiggy via Google Pay was successful. UPI Transaction ID: 412398765432."
    lbl2, _, _, _ = predict_image_text_scam(benign_pay)
    _, rule_score2, _ = extract_context_indicators(benign_pay)
    assert lbl2 == "Safe"
    assert rule_score2 == 0

    # Scam screenshot text must be flagged Suspicious
    scam_bank = "SBI Alert: Your YONO account will be blocked in 2 hours. Update KYC at http://sbi-kyc-verify.xyz"
    lbl3, prob3, _, _ = predict_image_text_scam(scam_bank)
    inds3, rule_score3, _ = extract_context_indicators(scam_bank)
    assert lbl3 == "Suspicious" and prob3 >= 0.5
    assert rule_score3 >= 30 and len(inds3) >= 1

    # Invalid file upload rejected cleanly with HTTP 400
    bad_upload = client.post(
        "/v1/content/analyze-image",
        files={"file": ("notes.txt", b"not an image", "text/plain")},
    )
    assert bad_upload.status_code == 400

    # End-to-end analyze_image_content with extra_text fallback when server Tesseract is unavailable
    import base64
    from io import BytesIO
    from PIL import Image

    buf = BytesIO()
    Image.new("RGB", (60, 20), color="white").save(buf, format="PNG")
    data_url = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    res = client.post(
        "/v1/content/analyze",
        json={
            "inputType": "image",
            "fileName": "scam.png",
            "imageDataUrl": data_url,
            "text": scam_bank,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["recommendation"] == "suspicious"
    assert body["riskCategory"] in {"MEDIUM", "HIGH"}
    assert body["modelPrediction"] == "Suspicious"
