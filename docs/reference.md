# 🛠️ Badges & Reference

## 1. Dashboard Badge & Icon Legend
| Badge | Meaning |
| :--- | :--- |
| **🚗✓** | Passed Drive Test |
| **💳** | Coast Fuel Card Enrolled |
| **🔋** | EVGo Charging Enabled |
| **⚡** | Go-Fast Certified Tech |
| **🎓** | Certified Trainer |
| **⚠️ Needs Training** | Flagged for coaching |
| **🛑 Restricted** | Co-Driver Only hold |
| **🚨 Samsara** | Active safety violation |
| **💸 Idle Rental** | Rental < 30% used |
| **🍋 Repeat** | ≥ 3 service tickets / 90d |
| **⏰ Plate / 📄 Lease** | Expiring ≤ 30d |
| **📡✅ / 💳✅** | Samsara / Coast active |

## 2. Multi-Tab Sync & Concurrency Conflict Errors
Open tabs check `getStateVersion()` every **15 seconds** (paused when minimized) and silently refresh when another dispatcher makes a change. If two dispatchers act on the same van simultaneously, `LockService` blocks the second write with a **CONFLICT** message and refreshes your board so no shift is overwritten.
