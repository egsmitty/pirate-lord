# Phone check: 12 minutes, two phones

Automated tests play whole games in the browser engines of both kinds of phone, but some things only a
real phone can show. Best with one iPhone (Safari) and one Android (Chrome), both on the main Wi-Fi.

**Start (1 min)**

- [ ] `npm run lan` on the computer. Windows asks about the firewall the first time: allow _private_ networks.
- [ ] Both phones: scan the QR code with the camera. The game opens, nothing to install.
- [ ] Make a profile on each.

**Lobby (1 min)**

- [ ] iPhone: Create game, add a bot. Android: scan the lobby's QR code and land at the table directly.
- [ ] Host: Leave. The other phone goes home too and says why. Make a new table.
- [ ] Set sail.

**Playing (3 min)**

- [ ] Every card is readable at arm's length, and you hit the card you meant, also in the back row.
- [ ] Tap a card: it only lifts. Tap again: it plays. Next one: swipe up.
- [ ] "Your turn!" crosses the screen, and you notice it without being told. Android also buzzes; iPhones can't.
- [ ] Win a trick and tap your next card as fast as you can. It is played once, and everybody sees it.
- [ ] Play the Tigress as an Escape: her card turns over and she is in the boat.
- [ ] Pull down, pinch and double-tap: the page doesn't move, zoom or reload.
- [ ] Rotate in the middle of your turn, with a card lifted. It stays lifted and nothing is cut off, also beside the notch.

**Lock and unlock (2 min)**

- [ ] Lock the iPhone on its own turn. The Android shows it as Away within a few seconds.
- [ ] Wait a minute, unlock: same screen, still your turn, within about 2 seconds. Play a card.
- [ ] The other way round with the Android.
- [ ] Switch to another app for a minute and come back.

**Losing everything (2 min)**

- [ ] Close the browser tab on one phone. Open the address again: it comes straight back to the table.
- [ ] iPhone: Share, Add to Home Screen, open it from the icon. It asks who you are (its storage is
      separate): name, Continue, same seat. Online it first asks in Safari whether that is you: say yes there
      and go back to the icon. The bars of the browser are gone.
- [ ] Turn Wi-Fi off for 10 seconds during bidding. "Reconnecting…" appears and goes away by itself.

**A tablet, if there is one (1 min)**

- [ ] The game fills the screen, upright and on its side, and typing a name doesn't make it jump.

**The computer (1 min)**

- [ ] Ctrl+C in the middle of a trick, then `npm run lan` again. Both phones come back to the same trick.

**Worth knowing:** over plain http at home, a phone may dim and lock during long waits, because browsers
only allow keeping the screen awake over https. If that annoys you, set the phones to lock after 5 minutes.
