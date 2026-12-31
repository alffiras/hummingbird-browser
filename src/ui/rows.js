'use strict';
/* The settings by name, for the settings window (settings/settings.js) and for search. */
const Rows = (() => {
  /* what can be found by typing: where it is, its name, and other words people use for it */
  const FIND = [['look', 'Colour', 'color theme bird flower'], ['look', 'Size of the bar', 'circle big small'], ['look', 'When I stop using the bar', 'shrink hide fold'], ['look', 'Night mode', 'dark sunset theme'],
    ['search', 'Search with', 'engine google duckduckgo brave'], ['search', 'Suggest while I type', 'suggestions'], ['search', 'Short words', 'shortcut site yt wiki maps'],
    ['privacy', 'Keep my history', 'visited pages'], ['privacy', 'Forget now', 'delete clear erase history cache'], ['privacy', 'What sites may do', 'permissions camera microphone location notifications trackers allowed blocked'],
    ['memory', 'When pages sleep', 'auto automatic ram nap awake mb'], ['memory', 'Sleep when all is minimised', 'ram pages nap awake mb minimized'], ['memory', 'Sleep while I browse', 'ram pages nap awake mb out of sight'], ['memory', 'Every part', 'task manager process names'], ['files', 'Save to', 'downloads folder'], ['files', 'A folder for each room', 'downloads'], ['files', 'Ask me every time', 'downloads save as'],
    ['keys', 'Shortcuts', 'keyboard hotkey keys screenshot clip'], ['keys', 'Search, in any app', 'global find open'], ['keys', 'Larger text', 'zoom size bigger in'], ['keys', 'Smaller text', 'zoom size out'], ['pc', 'Start with Windows', 'startup login'], ['pc', 'Default browser', 'main links from other apps'], ['pc', 'Text on every site', 'font zoom size'], ['pc', 'Version', 'update new what’s news release notes'], ['pc', 'My setup', 'backup export import save bring'],
    ['pc', 'Another browser', 'move import bookmarks history chrome edge brave firefox opera switch']];
  const ON = [[true, 'On'], [false, 'Off']];
  /* the ones that are a choice of a few words */
  const PICK = { rest: [['stay', 'It stays open'], ['circle', 'It shrinks']], nightBy: [['me', 'When I say'], ['sun', 'At sunset'], ['win', 'Like Windows']], nap: [[2, '2 min'], [5, '5 min'], [15, '15 min'], [0, 'Never']], auto: [[true, 'Auto'], [false, 'I choose']], low: [[20, '20 sec'], [60, '1 min'], [300, '5 min'], [0, 'Never']], hints: ON, byroom: ON, ask: ON, login: ON };
  /* Those can be changed in search as well. How long the history is kept is not among them: a shorter time forgets pages, and that belongs beside its explanation. */
  const HERE = { 'When I stop using the bar': 'rest', 'Night mode': 'nightBy', 'Suggest while I type': 'hints', 'A folder for each room': 'byroom', 'Ask me every time': 'ask', 'When pages sleep': 'auto', 'Sleep when all is minimised': 'low', 'Sleep while I browse': 'nap', 'Start with Windows': 'login' };
  return { FIND, PICK, HERE, ON };
})();
