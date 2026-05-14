<div align="center">
  ![FlowForge AI](images/image1.jpg)
  
  <h1>FlowForge AI</h1>
  <h3>Build Powerful AI Automations Visually</h3>

  <p>
    <a href="#features">
      <img src="https://img.shields.io/badge/Features-8A2BE2?style=for-the-badge" alt="Features"/>
    </a>
    <a href="#tech-stack">
      <img src="https://img.shields.io/badge/Tech_Stack-00C7B7?style=for-the-badge" alt="Tech Stack"/>
    </a>
    <a href="#installation">
      <img src="https://img.shields.io/badge/Installation-FF6B6B?style=for-the-badge" alt="Installation"/>
    </a>
  </p>
</div>

---

## ✨ What is FlowForge AI?

**FlowForge AI** is a modern, self-hosted **visual workflow automation platform** with powerful AI capabilities. Drag, drop, and connect nodes to build complex automations — from simple notifications to advanced AI-powered workflows.

---

## 🚀 Key Features

![Key Features](images/image4.jpg)

- **Drag & Drop Workflow Builder** — Intuitive visual editor
- **AI Nodes** — OpenAI, Anthropic Claude, Gemini, Grok & more
- **Multiple Triggers & Integrations** — HTTP, Webhook, Google Sheets, Slack, Stripe, Notion, etc.
- **Execution History & Logs** — Full visibility into every run
- **Secure Credentials Vault** — Safely store API keys
- **Self-hosted & Open Source**

---

## 📸 Screenshots

### Workflow Editor

![Workflow Editor](images/image2.jpg)

### Dashboard

![Dashboard](images/image3.jpg)

### Tech Stack

![Tech Stack](images/image5.jpg)

---

## 🛠️ Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **UI**: shadcn/ui + Radix UI
- **Workflow Engine**: xyflow (React Flow)
- **Backend**: tRPC, Prisma + PostgreSQL
- **AI**: Vercel AI SDK
- **Workflow Execution**: Inngest
- **Others**: Better Auth, Sentry, Jotai, Zod

---

## 📥 Installation & Setup

### Prerequisites

- Node.js 20+
- PostgreSQL
- pnpm (recommended)

### Steps

```bash
# Clone the repository
git clone https://github.com/ojasss11/flowforge-ai.git
cd flowforge-ai

# Install dependencies
pnpm install

# Setup environment variables
cp .env.example .env.local

# Setup Database
pnpm prisma generate
pnpm prisma db push

# Run development server
pnpm dev
```

## 👨‍💻 About the Author

**Ojas Bidkar**  
🚀 Full-Stack Developer | Next.js & React Native Developer | 3D Web Developer

Building modern, scalable, and immersive digital experiences across web, mobile, and interactive 3D platforms.

**Skills & Expertise:**

- 💻 Full-Stack Development: Next.js, React, TypeScript, Node.js
- 📱 App Development: React Native
- 🌐 3D Web Development: Three.js, React Three Fiber
- ⚡ Frontend Engineering: Responsive UI, Performance Optimization
- 🛠️ Backend & APIs: REST APIs, Database Integration

**Connect with me:**

- **GitHub**: [ojasss11](https://github.com/ojasss11)
- **LinkedIn**: [Ojas Bidkar](https://www.linkedin.com/in/ojas-bidkar-17ba8927b/)
