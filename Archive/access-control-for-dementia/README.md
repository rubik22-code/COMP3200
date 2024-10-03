# Access Control for Dementia Patients

This repository contains the codebase for a dissertation project on access control systems for dementia patients. The system provides a collaborative approach to privacy management that respects patient autonomy while supporting caregiver needs.

## Features
- User-centered access control
- Caregiver management
- Privacy settings
- Access logging
- Emergency override mechanisms

## Project Structure

The project is organised into frontend and backend components:

- `frontend/`: React application with TypeScript for the user interface
- `backend/`: Python FastAPI application for the server logic

## Installation & Setup

### Prerequisites
Ensure the following are installed:
- Python 3.10+
- Node.js 18.2
- `pip`
- `npm`

---

### Backend Setup

1. Navigate to the backend directory and create a virtual environment:
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Start the backend server:
   ```bash
   uvicorn app.main:app --reload --port 5000
   ```

---

### Frontend Setup

1. Open a new terminal window.

2. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Start the frontend development server:
   ```bash
   npm run dev
   ```

---

### Seed the Database

To populate the database with sample patients and caregivers for testing:

```bash
python -m backend.app.utils.seed_database
```

Run this after starting the backend server.

---

## Development

Follow the setup instructions above. Run both frontend and backend servers concurrently in separate terminal windows for full-stack development.