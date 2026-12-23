# HACKSPRINT AI Microservice (FastAPI)

Standalone Python 3.11 FastAPI microservice for Entity Extraction, Correlation Analysis (`networkx`), Timeline Generation (`dateparser`), Content Analysis (TF-IDF + Logistic Regression + lexical rules), and Investigative Insights.

## Privacy & Security Guarantees
- **Stateless:** Inputs are never persisted beyond the HTTP request.
- **No Content Logging:** Default log level avoids printing case text or user content.
- **Static URL Analysis Only:** URLs are parsed lexically (`tldextract` + regex) and **never** fetched or resolved.
- **Prototype Model Notice:** The bundled scikit-learn classifier is trained on synthetic data (`/ai-service/data/synthetic_samples.csv`). It must be retrained and validated on real, reviewed datasets before official production use.

## Run Locally

```bash
cd ai-service
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
python train.py
uvicorn app.main:app --reload --port 8001
```

## Run Tests

```bash
pytest
```
