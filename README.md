<div align="center">

# Mikhmon Next

**Modern MikroTik Hotspot & Network Monitor built with Next.js 16, TypeScript, and Tailwind CSS.**

A modern, full-stack rewrite of [Mikhmon PHP](https://github.com/laksa19/mikhmonv3) featuring real-time monitoring, voucher generation, PPPoE management, and a built-in **Easy Setup** auto-configuration wizard.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![License: GPL-2.0](https://img.shields.io/badge/License-GPL--2.0-green?style=flat-square)](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [MikroTik Router Preparation](#mikrotik-router-preparation)
- [Deployment](#deployment)
- [Project Structure](#project-structure)
- [Security](#security)
- [Credits & Acknowledgments](#credits--acknowledgments)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**Mikhmon Next** is a web-based MikroTik Hotspot and Network Manager designed for ISPs, RT/RW Net operators, and network administrators. It connects directly to MikroTik RouterOS via the RouterOS API (`node-routeros`) and supports both local JSON storage for quick self-hosting and PostgreSQL (via Prisma) for cloud deployments such as Vercel.

---

## Features

### Easy Setup (Auto-Configuration Wizard)
Configure an unconfigured or partially configured MikroTik router in minutes through a guided 4-step wizard (`/easy-setup`):
- **Auto-Detection**: Automatically inspects the connected router (RouterOS v6/v7, physical interfaces, bridges, NAT, Hotspot, PPPoE) and displays a quick-setup banner on the Dashboard when no Hotspot or PPPoE Server is active.
- **4 Built-in Presets**:
  - *Hotspot Voucher Standard* (WAN DHCP + NAT, Bridge LAN, DHCP Server, Hotspot Server)
  - *Hybrid Hotspot + PPPoE Server* (WAN PPPoE Client + NAT, separate bridges for Hotspot & PPPoE customers with speed profiles)
  - *P2P Static (`/30`) + Hotspot Voucher* (WAN Static `/30`, P2P `/30` downlinks + static routes, Bridge + Hotspot)
  - *Bridge + Hotspot Only* (ideal for branch routers / access points)
- **Custom Templates**: Save, manage, and reuse your own configuration templates (stored in PostgreSQL or `data/setup-templates.json`; WAN PPPoE passwords are automatically stripped before saving).
- **Live `.rsc` Script Preview & Export**: Generate RouterOS v6/v7 compatible CLI scripts to copy or download for Winbox Terminal.
- **Safe & Idempotent Execution**: Pre-setup `.backup` creation, *skip-if-exists* mode, and anti-lockout ordering that binds the active management port last.

### Dashboard & Monitoring
- Real-time system resource monitoring (CPU load, free memory, free storage, uptime, RouterOS version & board model)
- Live interface traffic monitoring with interactive Recharts area charts
- Active Hotspot users & total users overview
- Real-time Hotspot log viewer

### Hotspot & Voucher Management
- **Users**: Add, edit, delete, enable/disable, and reset counters for Hotspot users
- **Bulk Generate**: Generate voucher batches with customizable prefixes, lengths, character sets, and profiles
- **User Profiles**: Create and manage rate limits, shared users, session/idle/keepalive timeouts
- **Active, Hosts, IP Bindings & Cookies**: Monitor active sessions, connected hosts, bypassed/blocked bindings, and cookies
- **Quick Print & Voucher Templates**: Print vouchers (Default, Small, Thermal, QR code) with customizable HTML/Mustache templates and custom logo upload

### PPP Management
- **Secrets**: Manage PPPoE/PPP customer accounts and speed profiles
- **Profiles**: View PPP profiles
- **Active**: Monitor active PPP sessions

### Reports & System Tools
- **Sales Report**: Daily and monthly income filtering with CSV export and record cleanup
- **DHCP Leases**: Inspect active DHCP server leases
- **Traffic Monitor**: Dedicated per-interface bandwidth monitoring
- **System Control**: View/manage Scheduler, Hotspot & User logs, Reboot, and Shutdown
- **Multi-Router Support**: Save and switch between multiple MikroTik routers from the Admin panel

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript 5 (Strict Mode) |
| **UI & Styling** | Tailwind CSS 4, shadcn/ui, Lucide Icons |
| **Data Visualization** | Recharts, TanStack React Table |
| **Authentication** | NextAuth.js v5 (Auth.js) |
| **Validation** | Zod |
| **Database / ORM** | Prisma 7 (PostgreSQL) with local JSON fallback |
| **MikroTik Client** | `node-routeros` |

---

## Prerequisites

- **Node.js** `18.18+` (or `20+` LTS recommended)
- **MikroTik RouterOS** (v6 or v7) with API service enabled (default port `8728`)
- A RouterOS user account with API access permissions

---

## Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/kacalayar/mikhmon-next.git
   cd mikhmon-next
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Generate a secure `AUTH_SECRET` and update `.env`:
   ```bash
   openssl rand -base64 32
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open the application**
   Visit [http://localhost:3000](http://localhost:3000) and sign in with the default credentials:
   - **Username**: `admin`
   - **Password**: `admin`

   > **Important**: Change the default admin credentials immediately after your first login via **Admin Settings** (`/sessions`).

---

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `AUTH_SECRET` | Yes | — | Secret key used for NextAuth.js and AES-256-GCM session/password encryption |
| `ADMIN_USERNAME` | No | `admin` | Default administrator username |
| `ADMIN_PASSWORD` | No | `admin` | Default administrator password |
| `DATABASE_URL` | No | — | PostgreSQL connection string (when omitted, data is stored locally in `data/`) |
| `POSTGRES_URL` | No | — | Alternative PostgreSQL URL (auto-provided by Vercel Postgres) |

---

## MikroTik Router Preparation

Ensure the RouterOS API service is enabled and accessible from your Mikhmon Next host:

```rsc
# Enable API service on port 8728
/ip service set api disabled=no port=8728

# Optional: restrict API access to your server IP/subnet
# /ip service set api address=192.168.88.0/24

# Create a dedicated API user (recommended)
/user add name=mikhmon password=your-strong-password group=full
```

---

## Deployment

### Self-Hosted (Node.js)

```bash
npm run build
npm start
```

> **Note for Windows**: If `next build` encounters a Turbopack junction error (`os error 80`), build using `npx next build --webpack`.

### Deploy to Vercel (with PostgreSQL)

1. Push your repository to GitHub and import it into [Vercel](https://vercel.com).
2. Attach a **PostgreSQL** database (e.g., Vercel Postgres / Neon) so `DATABASE_URL` or `POSTGRES_URL` is configured.
3. Set `AUTH_SECRET` in Vercel Environment Variables (`openssl rand -base64 32`).
4. Push the Prisma schema to your database:
   ```bash
   npx prisma db push
   ```
5. Deploy or redeploy the project.

> **Storage Behavior**: When `DATABASE_URL` or `POSTGRES_URL` is configured, router profiles and custom Easy Setup templates are persisted in PostgreSQL (`routers`, `setup_templates`). Otherwise, they are stored locally in `data/routers.json` and `data/setup-templates.json`.

---

## Project Structure

```text
mikhmon-next/
├── prisma/
│   └── schema.prisma           # Prisma schema (Router, AdminConfig, SetupTemplate)
├── src/
│   ├── app/
│   │   ├── (admin)/            # Router & admin session management
│   │   ├── (dashboard)/        # Main dashboard, Easy Setup, Hotspot, PPP, Reports
│   │   ├── api/                # REST API route handlers (including /api/setup/*)
│   │   └── login/              # Authentication page
│   ├── components/
│   │   ├── layout/             # App & Admin sidebars, header
│   │   ├── print/              # Voucher print card components
│   │   ├── providers/          # Session & Theme providers
│   │   ├── setup/              # Easy Setup wizard components
│   │   └── ui/                 # Reusable shadcn/ui primitives
│   ├── lib/                    # RouterOS client, crypto, rate-limit, presets, Zod schemas
│   └── types/                  # TypeScript interfaces
├── data/                       # Local JSON storage (gitignored in production)
└── public/                     # Static assets
```

---

## Security

- **Encrypted Storage & Cookies**: Router passwords are encrypted at rest with `AES-256-GCM` (`enc:` prefix), and active router sessions are stored in encrypted `httpOnly` cookies.
- **Input Validation**: All API endpoints validate incoming payloads with Zod schemas.
- **Rate Limiting**: Built-in rate limiting across `auth`, `sensitive`, `api`, and `readonly` endpoints.
- **Security Headers**: Configured in `next.config.ts` and `proxy.ts` (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

---

## Credits & Acknowledgments

- **Original Mikhmon PHP**: [Laksamadi Guko](https://github.com/laksa19) ([github.com/laksa19/mikhmonv3](https://github.com/laksa19/mikhmonv3))
- **Mikhmon Next Author**: [Kacalayar](https://github.com/kacalayar)
- Built with [Next.js](https://nextjs.org/), [shadcn/ui](https://ui.shadcn.com/), and [MikroTik RouterOS](https://mikrotik.com/).

---

## Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feat/amazing-feature`)
3. Commit your changes (`git commit -m "feat: add amazing feature"`)
4. Push to the branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

---

## License

This project is licensed under the **GNU General Public License v2.0 (GPL-2.0)** — consistent with the original Mikhmon PHP project.
