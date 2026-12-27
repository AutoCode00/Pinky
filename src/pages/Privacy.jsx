import { Link } from '../lib/router.jsx'
import { Logo } from '../ui/Fingers.jsx'
export const Privacy = () => (
  <main class="prose">
    <Link to="/" aria-label="Pinky, home"><Logo /></Link>
    <h1 class="serif">Privacy, in plain words</h1>
    <h2>Public promises</h2>
    <p>The words, the date, both wallet addresses, your friend’s line back and your answers are written to BOT Chain. Anyone can read them, and nobody can erase them, us included. Taking an offer back clears it from the app, but not from the chain’s history.</p>
    <h2>Just between us</h2>
    <p>Only a fingerprint of your words goes on-chain. The words travel in your link after the “#”, a part browsers don’t send to servers, and are saved in your two browsers. Anyone who has the full link can read them, so send it the way you’d send a secret. If you both lose it, the words are gone.</p>
    <h2>The writing helper</h2>
    <p>When you ask for a clearer version, your sentence is sent once to our helper on Cloudflare and to Anthropic, whose AI writes the suggestion. We don’t log or store it. Anthropic may keep requests for a limited time under its own terms. If you never press the button, nothing is sent.</p>
    <h2>Everything else</h2>
    <p>There are no accounts, cookies, ads or analytics. Photos and nicknames stay on your device. The app talks to a BOT Chain node to read promises, and that node can see your IP address, as any website can.</p>
    <Link class="pill" to="/app">Back to my promises</Link>
  </main>
)
