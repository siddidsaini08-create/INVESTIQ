# 🚀 INVESTIQ — Behavioral Finance Simulator

## 📌 Project Overview

INVESTIQ is a **behavioral finance simulation platform** designed to help users overcome the fear of investing.

Young investors often avoid markets due to fear of loss and emotional decision-making. INVESTIQ solves this by providing a **risk-free virtual trading environment** where users can experience real market scenarios and understand their psychological biases.

The platform simulates real-world trading conditions and analyzes user behavior to identify patterns such as:

* Panic Selling
* Overconfidence Bias
* FOMO (Fear of Missing Out)

Users receive insights and feedback to improve decision-making and build confidence before investing real money.

---

## 🎯 Problem Statement

> Young users fear investing due to fear of loss.
> If investment risk is simulated before real exposure, fear can be reduced.

---

## ✨ Key Features

* 💰 **Virtual Trading Simulator**

  * Trade stocks, global assets, and crypto using virtual capital

* 📊 **Real-Time Market Simulation**

  * Simulated live price movements using volatility models

* 🧠 **AI-Based Behavioral Analysis**

  * Tracks emotional trading patterns and decision timing

* 📉 **Loss Probability & Risk Insights**

  * Helps users understand potential outcomes before investing

* 📈 **Interactive Charts**

  * Built using Chart.js and ApexCharts

* 👤 **User Authentication**

  * Sign up / Sign in system using local storage

---

## 🛠️ Tech Stack Used

### Frontend

* HTML5
* CSS3 (Custom UI + Animations)
* JavaScript (Vanilla JS)

### Libraries & Tools

* Chart.js (data visualization)
* ApexCharts (advanced charts)
* Three.js (visual effects)

### APIs / External Services

* CoinGecko API → Crypto price data 
* Finnhub API → Stock market data + searchable stock symbol catalog (optional integration)
* Yahoo Finance chart endpoint → fallback stock quote refresh
* Groq API → AI-based insights (API key configured in code) 

---

## ⚙️ Setup Instructions

Follow these steps to run the project locally:

### 1️⃣ Clone the repository

```bash
git clone https://github.com/your-username/investiq.git
cd investiq
```

### 2️⃣ Open the project

Since this is a frontend-based project, no backend setup is required.

You can simply open:

```bash
index.html
```

OR use Live Server (recommended in VS Code):

```bash
Right click → Open with Live Server or golive
```

---

## 🔑 API Setup (Optional but Recommended)

To enable full functionality:

### Add your API keys in `script.js`:

```javascript
const GROQ_API_KEY = "your_api_key_here";
const FINNHUB_API_KEY = "your_api_key_here";
```

If not added:

* The app will still run using simulated (synthetic) data

---

## 📂 Project Structure

```
INVESTIQ/
│── index.html      # Main UI & structure
│── styles.css      # Styling and animations
│── script.js       # Core logic & simulation engine
```

---

## 🧠 How It Works

1. User gets virtual capital (simulation environment)
2. Trades assets based on market conditions
3. System tracks decisions and behavior
4. AI analyzes emotional patterns
5. Provides insights + alternative rational outcomes

---

## 🚀 Future Improvements

* Real-time brokerage API integration
* Advanced AI coaching (LLM-based feedback)
* Mobile app version
* Leaderboard for Healthy Competetion
* Portfolio recommendation engine

---


## 👨‍💻 Contributors

* Code Crushers
Jashanpreet Singh(Backend)
Mannat Vohra(UI/UX)
Raghav Jindal(Frontend)
Siddid Saini(Research)
