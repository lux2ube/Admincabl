---
name: CABL checkout WhatsApp handoff
description: Product rule for completing store orders and handling checkout failures.
---

Create the order through the API before automatically redirecting to WhatsApp. On confirmed success, include the saved order ID and server-calculated summary, then clear the cart. If save status is uncertain, preserve the cart and offer a manual WhatsApp fallback that clearly says electronic saving was not confirmed; never silently present an unconfirmed order as saved.

**Why:** The user reports checkout errors and expects order handoff through WhatsApp.

For the checkout sequence, request name and phone first, then delivery address and shipping/payment. Keep cash on delivery first and selected by default; make email optional and secondary. Put the order-submit button after the order summary and all checkout fields on both mobile and desktop.

**Why:** The user explicitly prioritizes phone-based ordering, cash on delivery, and a final confirmation action over email collection.

**How to apply:** Preserve this sequence whenever modifying the CABL checkout UI, alongside the saved-order-first WhatsApp handoff above.

In the delivery step, ask for city before the detailed address. Keep the mobile checkout compact; prefer concise selectors over tall repeated option cards. When a selected payment method requires a transaction reference, explain that the customer must copy the transaction ID from the payment receipt and require it before submission. Include the entered reference in the WhatsApp order details.

**Why:** The user reported that the city/address order was confusing, checkout required too much scrolling, and customers did not know a transaction ID was mandatory.

**How to apply:** Follow these checkout usability rules on mobile and desktop; preserve server validation for required payment references.
