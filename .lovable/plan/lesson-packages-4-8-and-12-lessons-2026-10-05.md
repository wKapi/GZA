# Lesson packages (4, 8 and 12 lessons)

Students pay once for a block of lessons with one tutor at a lower price per lesson, then book each lesson from that balance. All text in Georgian and English. Payment stays a test payment for now.

## Step 1: Core (built first)
- **Tutor settings (Teach page):** turn Starter (4), Steady (8) and Monthly (12) on or off, set a discount between 0 and 20% for each, set a limit on active package students, and pause new packages.
- **Tutor profile:** the booking card gets two tabs, Single lesson and Packages. Each package card shows the price per lesson, the total, how much you save, how long you have to use it, and a "Best value" badge on Monthly. There's also a new "Lesson packages" comparison block.
- **Tutor cards and search:** a "Packages from X ₾ / lesson" tag, an "Offers packages" filter and a "Lowest price per lesson" sort option.
- **Buying a package:** four steps (Package, Details, Pay, Schedule). In the last step you can pick a weekly pattern, the lessons get booked automatically, and any week that doesn't fit shows "Pick a time".
- **Using a package:** "Use my package · N lessons left" on the tutor profile. Booking from the balance needs no payment.
- **Rules:** cancel 12 hours or more before the lesson and it goes back to your balance. Cancel later and the lesson is used up, except the first late cancellation, which is forgiven once. If the tutor cancels, the lesson goes back and you get 7 more days. You can ask once for a 14-day extension. Lessons expire at 23:59 Tbilisi time on the last day.
- **Money:** the total is held when you pay and split evenly across the lessons. The tutor gets each lesson's share, minus Gza's 15%, 24 hours after that lesson. Refunds only come from money that hasn't been paid out yet. "Not a fit" after the first lesson refunds the rest.
- **My lessons:** a "My packages" card with a progress ring, next lesson, use-by date (orange at 7 days left, red at 2), "Book next lesson" and an expired view.
- **Demo data:** every tutor offers all three packages, except Armen (Starter and Steady only) and Davit (Monthly only).

## Step 2: Marketing and extras
- A "Pick your pace" section on the home page with animated route dots and a live price example (Nino, Levan, Tamar). New "How it works" step 3 text, a footer link, and updated FAQ.
- A public /packages explainer page.
- A packages card on the quiz result.
- Tutor earnings show a "Package" label and the discount line.
- Admin settings for package tiers and limits, and admin tools to extend packages and add a free goodwill lesson.
- A calendar file with all your lessons.

## Later (needs things from you)
- Purchase and reminder emails need the email domain to be set up.
- Promo codes, invoice PDFs, chargebacks and auto-renew wait for real payments.

## Technical details
- New tables: package_tiers (admin defaults), tutor_package_offers, package_purchases (price and discount locked when bought, valid_until, grace_used, extension_used, status). bookings.package_purchase_id, payments.package_purchase_id. Each table gets grants and RLS for owners only.
- New SECURITY DEFINER functions: buy_package_test, book_from_package, schedule_package_pattern, cancel_booking extended for package rules, request_extension, set_my_package_offers. release_escrow pays out per lesson and handles expired lessons.
- Money is stored in tetri as whole numbers, rounded half up. The last lesson gets any leftover tetri.
