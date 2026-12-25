/**
 * Release notes shown in Settings → What's new.
 *
 * Add a new entry at the top for every update, bump the version in
 * package.json to match, then push. Keep entries short and user-facing.
 */
export const RELEASES = [
  {
    version: '1.5.0',
    date: '2026-12-25',
    title: 'Resibo sa bawat bayad',
    highlights: [
      'Awtomatikong lumalabas ang resibo pagkatapos mag-record ng bayad sa utang o sa Sa Akin, may resibo number, halaga, bagong balanse, at status.',
      'Mabubuksan muli ang resibo ng kahit anong lumang bayad mula sa payment history ng bawat utang o may utang sa akin.',
      'May Print / PDF at Copy buttons ang resibo, at hintay muna bago lumabas ang Undo toast habang nakabukas ito.',
    ],
  },
  {
    version: '1.4.1',
    date: '2026-12-22',
    title: 'Total balance kada category',
    highlights: [
      'Ipinapakita na sa Utang filters ang kabuuang natitirang balance ng bawat category, gaya ng SPayLater at Sloan.',
      'Kasama ang total sa All filter at sumusunod ito sa Hide amounts setting.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-22',
    title: 'Daily at weekly earning target',
    highlights: [
      'Makikita sa Home kung magkano ang target kitain o itabi kada araw at kada linggo para ma-cover ang average monthly due.',
      'Naka-base ang estimate sa 30 araw kada buwan; puwedeng i-hide kasama ng ibang amounts.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-22',
    title: 'Weekly at biweekly na hulog',
    highlights: [
      'Puwede nang mag-set ng weekly, every 2 weeks, monthly, o one-time na schedule sa bawat utang.',
      'Tamang due dates na ang payoff plan, calendar, payment recording, at what-if simulator para sa bawat recurring schedule.',
      'Ipinapakita ng monthly due ang average na katumbas ng weekly at biweekly na hulog.',
    ],
  },
  {
    version: '1.2.1',
    date: '2026-12-22',
    title: 'Mas tumpak na debt-free date at monthly due',
    highlights: [
      'Inaayos ang pagbasa ng amounts tulad ng 1,500, 1.500, at 1.5k para hindi maliit na halaga ang ma-save sa monthly installment.',
      'Ang Monthly due total ay sumusunod na sa aktwal na natitirang balanse ng bawat utang, kasama ang huling installment.',
      'May live payoff preview at warning na sa Add/Edit utang kapag aabot ng 100+ years ang installment, at hindi na nagpapakita ng absurdong taon gaya ng 2193.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-22',
    title: 'Monthly payment sa Sa Akin',
    highlights: [
      'May optional na monthly payment na ang bawat may utang sa Sa Akin, kasama ang buwanang total sa summary at payments left sa details.',
      'Kapag may monthly payment, ito na ang default amount sa Record payment at may quick chip para piliin ito ulit.',
      'Lumalabas ang monthly payment sa cards at details, at kasama pa rin sa backup at import.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-22',
    title: 'What-if simulator + mas malinaw na Home',
    highlights: [
      'What-if simulator sa Plan: magdagdag ng extra bawat buwan o one-time lump sum at makita agad ang bagong debt-free date, payoff order, at monthly forecast.',
      'Home: bagong Sa Akin snapshot at “Due this week” strip para mabilis makita ang mga malapit nang bayaran.',
      'Mas malinaw na filter chips na may bilang at nananatili sa itaas habang nag-i-scroll.',
      'Settings: What’s new at Refresh button para makuha agad ang pinakabagong version.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-20',
    title: 'Sa Akin + backup v2',
    highlights: [
      'Bagong Sa Akin tab para sa mga taong may utang sa’yo, kasama ang partial payments at payment history.',
      'JSON backup v2 na kasama na ang receivables.',
      'Mas maayos na dark mode at in-app update bar na may Refresh.',
    ],
  },
]

export const LATEST_RELEASE = RELEASES[0]

export function formatReleaseDate(date) {
  if (!date) return ''
  const parsed = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}
