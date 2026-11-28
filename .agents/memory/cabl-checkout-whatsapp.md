---
name: CABL checkout WhatsApp handoff
description: Product rule for completing store orders and handling checkout failures.
---

Create the order through the API before automatically redirecting to WhatsApp. On confirmed success, include the saved order ID and server-calculated summary, then clear the cart. If save status is uncertain, preserve the cart and offer a manual WhatsApp fallback that clearly says electronic saving was not confirmed; never silently present an unconfirmed order as saved.

**Why:** The user reports checkout errors and expects order handoff through WhatsApp.

**How to apply:** For checkout and order-tracking changes, keep the database order as the source of truth and WhatsApp as the communication channel.
