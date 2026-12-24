# Parlour · The Great Pudding Heist

One television, **3 to 8 phones** and a butler who spent eleven weeks stirring a pudding. It has vanished. Snow has closed the road to Mistletoe Hall, so one of you took it.

[Open the doors on the TV](https://parlour.ngnc.net/tv) · [Join on a phone](https://parlour.ngnc.net/) · [See the game in pictures](docs/gallery.md)

![The opening screen, with the snowy house at dusk and the gold Open the doors button](docs/screenshots/doors.jpg)

## Have a game

1. Open the TV link in a browser on the big screen. A laptop plugged into the television works too. Press **Open the doors** to enable sound. Mr Figgis speaks on the TV, with captions.
2. Each guest scans the QR code on the **live TV** or opens the phone link and types the four letters. Choose a nickname and an available portrait. There are no accounts or apps to install.
3. The first connected guest leads. Once three guests are connected, choose a length and press **Start the Mystery**. The **Leader** menu on that phone pauses, skips or removes a guest.
4. Hold the wax seal privately and let go to hide your role. One guest is the thief. Everyone plays all three rounds.

| Game | Tall Tales | Sketches | Wild Guesses | 3 guests | 8 guests |
| --- | ---: | ---: | ---: | ---: | ---: |
| Short | 2 | One each | 2 | 10 min | 11½ min |
| Full | 4 | One each | 5 | 14 min | 16 min |

These are rounded measurements from browser games using two thirds of each answer timer, from the opening story to the podium. The eight-seat tests include two departures during Wild Guess. Leave a little longer for a roomful of people arguing about the answer.

### Three rounds and a theft

**Tall Tales.** Fill a gap in a true story with a plausible lie. If you accidentally type the truth, your phone quietly asks for another invention. Find the real answer for 1,000 points. Each guest who believes your lie earns you 500.

**Sketchy Evidence.** You have 75 seconds to draw a secret title. No words. Figgis pins the drawings up in a shuffled order. Choose the right title for 500 points. The artist earns 250 per correct guess.

![A Christmas pudding on the run, pinned to the studio wall beside four possible titles](docs/screenshots/sketch.jpg)

**Wild Guess.** Move the slider or tap a step button to choose a number. The three closest places earn 1,000, 600 and 300. An exact guess adds 500. Ties share the higher place, so two firsts are followed by third.

**The Hush** follows each round. Everyone taps another guest. Innocents add to the suspicion board. The thief secretly takes half of someone’s earnings for that round. Figgis gives a clue. Watch the hats, spectacles, red clothing and animals. After the first two scoreboards there is a cracker joke.

**The Accusation.** Each innocent who identifies the thief earns 1,500. Each wrong innocent earns the thief 750. More than half the innocents must be right to catch the thief. The highest score wins the game, even if the pudding gets away. The leader can choose **Play again** to keep the guests and draw unused questions first.

## Running your own copy

The repository is private. The commands assume Git access to it. Choose one route, starting in a directory where you want a new copy.

### Node on macOS or Linux

Install Git and Node.js 24 with npm. No voice software, API credentials or database are needed to play.

```sh
git clone https://github.com/ciscosurplus/parlour.git
cd parlour
node --version
npm ci
npm run build
npm start
```

### Docker

Install Git and Docker with the daemon running. This route includes Node and builds the client inside the image.

```sh
git clone https://github.com/ciscosurplus/parlour.git
cd parlour
docker build -t parlour .
docker run --rm -p 3000:3000 parlour
```

### Get the phones into the room

Keep the terminal open. Visit [the local TV](http://localhost:3000/tv) for a same-computer check. To play with phones, put the laptop and phones on the same Wi-Fi. Find the laptop’s Wi-Fi address in network settings, or use one of these commands.

```sh
# Mac, when Wi-Fi is en0
ipconfig getifaddr en0
# Linux, choose the Wi-Fi interface
ip -4 -brief address
```

On the TV **replace localhost with the laptop’s Wi-Fi address** in `http://localhost:3000/tv` before opening the doors. The QR code uses that address. Phones can also open the same address without `/tv`. On a phone, localhost means the phone itself. Allow local connections through the laptop firewall on trusted Wi-Fi. No router port forwarding is needed. Press Ctrl+C to stop.

### Coolify

Use [the Coolify guide](docs/hosting.md) for a new private GitHub installation, the existing release commands, media changes, rollback and restart. Run one instance. A restart ends every active game.

| Setting | When to use it |
| --- | --- |
| `PORT` | Defaults to 3000. Leave it alone unless another service needs that port. With Docker change the host side of the mapping, for example `-p 8080:3000`. |
| `TRUST_PROXY` | Leave unset on a laptop, ordinary Docker host or direct public origin. Set to `1` only behind an exclusive trusted Cloudflare path that supplies the visitor address. |

## If someone drops out

- Refresh or reopen the same page in the same browser profile. A local seat token restores the guest. A second tab in that profile takes over the seat. Use separate browser profiles when trying several guests on a laptop.
- Offline guests keep their seats and do not hold up answers. The earliest guest still connected becomes leader. Only a connected guest can be chosen as thief at Start.
- If the TV disconnects for five seconds during play, the game pauses. Reopen the TV and tap **Open the doors**. On a replacement TV, choose **Rejoin an existing room** and enter the code while the old TV is disconnected.
- If joining fails, check the address, code and Wi-Fi. Guest networks may block device-to-device connections. After Start, only returning guests can enter. If the TV is silent, check browser audio permissions and reopen the doors. Captions work without audio.
- Rooms live in memory. An unclaimed lobby expires in three minutes. A claimed room with everyone disconnected lasts ten minutes. The usual idle limit is two hours. A restart or deployment clears all rooms.

## Behind the scenes

[Build an episode, record Figgis and run the tests](docs/workshop.md) · [Original prompts](prompts/README.md) · [Making of](docs/making-of.md) · [Credits and licences](docs/credits.md) · [Current brief](BRIEF.md)

The browser tests include mobile WebKit and simulated keyboard sizes. **No physical iPhone or living-room TV has been tested. Nobody has listened to the complete voice track from start to finish.** The project has no licence set.
