const WORDS = {
  NotFound: 'This promise isn’t here anymore. It may have been taken back.',
  NotYours: 'This one is between two other wallets.',
  NeedsSomebodyElse: 'This one needs somebody else.',
  AlreadyLinked: 'Somebody already linked pinkies on this one.',
  NotLinkedYet: 'Nobody has linked pinkies yet.',
  AlreadyFinished: 'This one is already settled.',
  TooEarly: 'Not yet. You can answer from the day itself.',
  DateHasPassed: 'That date has passed. Pick a new one.',
  DateTooFar: 'That date is a little too far away.',
  TooLong: 'That’s a bit long. Try fewer words.',
  InviteNeeded: 'Ask your friend to send the full link.',
  ReplyWouldBePublic: 'This promise is just between you, so replies stay off-chain.',
}
export function say(e, iface) {
  const code = e?.code ?? e?.info?.error?.code
  if (code === 'ACTION_REJECTED' || code === 4001 || e?.info?.error?.code === 4001) return 'You closed the wallet window. Nothing was sent.'
  if (code === -32002) return 'Your wallet is already asking. Open it to continue.'
  if (code === 'INSUFFICIENT_FUNDS') return 'Your wallet needs a little BOT for gas.'
  if (e?.friendly) return e.message
  let name = e?.revert?.name ?? e?.name
  for (const d of [e?.data, e?.info?.error?.data, e?.info?.error?.data?.data, e?.info?.error?.data?.originalError?.data]) {
    if (typeof d === 'string' && d.length >= 10) { try { name = iface?.parseError(d)?.name ?? name } catch { /* not ours */ } }
  }
  if (WORDS[name]) return WORDS[name]
  if (code === 'NETWORK_ERROR' || code === 'TIMEOUT' || /fetch|network/i.test(e?.message ?? '')) return 'BOT Chain didn’t answer. Check your connection and try again.'
  return 'That didn’t go through. Nothing changed, so you can try again.'
}
export const friendly = (message, extra) => Object.assign(new Error(message), { friendly: true }, extra)
