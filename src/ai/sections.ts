import type { AdKind, ExtraKind, SectionKind } from '@/domain/content'

export interface SectionGuide {
  label: string
  tone: 'dignified' | 'comic'
  words: number
  /** What this section is and what the interview should dig for. */
  focus: string
}

/** Ryan's call: warm and dignified for the real stories, deadpan comedy for the rest. */
export const SECTION_GUIDES: Record<SectionKind, SectionGuide> = {
  'front-page-lead': { label: 'Front-page lead story', tone: 'dignified', words: 350, focus: 'The wedding itself and how the couple met: the first meeting, a turning point, the proposal, what friends say about them together.' },
  'human-interest-feature': { label: 'Human-interest feature', tone: 'dignified', words: 300, focus: 'A warm story about family or friends: a tradition, a trip, grandparents, how the two families came together.' },
  profile: { label: 'Profile', tone: 'dignified', words: 220, focus: 'One person in the wedding party or family: who they are, how they know the couple, one telling anecdote.' },
  'wedding-announcement': { label: 'Wedding announcement', tone: 'dignified', words: 180, focus: 'Formal announcement: names, parents, date, venue, officiant, attire, where the couple will live.' },
  editorial: { label: 'Editorial', tone: 'dignified', words: 220, focus: 'The paper’s opinion on the couple and on marriage, gently witty.' },
  'letters-to-the-editor': { label: 'Letters to the editor', tone: 'comic', words: 260, focus: 'Three or four short letters "from" guests or relatives with affectionate teasing and advice. Sign each with a first name and a town.' },
  'fake-display-ad': { label: 'Display ad', tone: 'comic', words: 60, focus: 'A mock ad for something from the couple’s life: the bar where they met, a favorite restaurant, a pet.' },
  classifieds: { label: 'Classifieds', tone: 'comic', words: 220, focus: 'Six to ten short classified listings: lost and found, for sale, help wanted, personals, all about the couple and guests.' },
  horoscope: { label: 'Horoscope', tone: 'comic', words: 200, focus: 'Horoscopes for the couple and wedding party, predicting wedding-day events.' },
  weather: { label: 'Weather', tone: 'comic', words: 80, focus: 'A forecast for the wedding day in weather-report style: happy tears, scattered dancing.' },
  'schedule-of-events': { label: 'Schedule of events', tone: 'dignified', words: 120, focus: 'The real timeline of the day with times and places.' },
  menu: { label: 'Menu', tone: 'dignified', words: 100, focus: 'The real menu, dish by dish, with a short description of each.' },
  'police-blotter': { label: 'Police blotter', tone: 'comic', words: 180, focus: 'Short deadpan "incident reports" about harmless wedding mischief by guests.' },
  'sports-recap': { label: 'Sports recap', tone: 'comic', words: 200, focus: 'The couple’s relationship or a family rivalry reported as a sporting event.' },
  'obituary-of-bachelorhood': { label: 'Obituary of bachelorhood', tone: 'comic', words: 180, focus: 'A mock obituary for single life, listing its habits and who "survives" it.' },
  'advice-column': { label: 'Advice column', tone: 'comic', words: 220, focus: 'Two or three reader questions answered by the newlyweds or a relative.' },
}

export const AD_GUIDES: Record<AdKind, string> = {
  display: 'A bold mock display ad: a big headline and two or three punchy lines.',
  classified: 'A single short classified listing.',
  sponsor: 'A "this page sponsored by" box for a friend, relative, or pet.',
}

export const EXTRA_GUIDES: Record<ExtraKind, string> = {
  weather: 'A wedding-day forecast as 4 to 6 lines such as "Morning: clear skies, light nerves".',
  horoscope: 'One line each for the couple and key guests, labelled with their name or sign.',
  schedule: 'The day’s timeline, one line per event, labelled with the time.',
  menu: 'One line per course or dish, labelled with the course.',
  index: 'An "Inside Today" index, one line per section, labelled with the section and ending with its page.',
}
