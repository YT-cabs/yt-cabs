# Final39 active trip visible after Accept
ROOT CAUSE: driverFormBusy() compared every field to el.defaultValue.
<pType> is a <select> — selects have no defaultValue (undefined), so
value "Sedan" counted as busy FOREVER. refreshDriver() therefore never
redrew the driver sheet after first render: Accept overlay closed,
customer saw accepted, but driver sheet never showed the active trip
(Reached/start-code/Start/End unreachable). Same class as final38.
FIX:
- driverFormBusy: <select> compared to default-selected option.
- refreshDriver(force): active-trip id/status transition ALWAYS
  redraws (form values captured/restored); queued force if busy.
- acceptOffer(): uses accept response booking immediately
  (offer=null, active=booking, draw + scroll to .active-trip + toast),
  closes drawer/menu, then refreshDriver(true).
- Poll: if poll offer/active key != shown state key, force refresh.
- Reached/Start/End refresh forced. Notification tap on active trip
  closes menu and scrolls to active card.
- Server unchanged except version (state/poll already returned active;
  new blood test proves accept->state/poll/notif-read/re-login restore
  ->reached->start code->started->end, customer lookup completed).
APK v3.9/code43, app-version 3.9/43, cache final39 (style6+app18).
