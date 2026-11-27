// ===========================================================================
// CENTRAL CONFIG — scheme name + regulator list + credentials
//
// YAHAN EDIT KARO aur save karo. Pura flow isi file se chalta hai.
// (Real env var > .env > yahan diya default — env override optional hai.)
// ===========================================================================

// 1) Scheme name — jis scheme par process karna hai.
//    Yahan likho, ya run par poocha jayega (run-flow.js).
const SCHEME_NAME = 'QA LDA Flow Test 14-1126-1230-58';

// 2) Regulators — approval chain (ordered). Har role ka naam, email, password,
//    aur noteTo (Noting tab me jise forward karna hai).
//
//    Flow har role par same:
//      login -> New Applications -> scheme Detail -> har tab ke docs Check
//      -> Noting (role select + message + Add Note) -> logout
//
//    AD       -> notes to DEPUTY DIRECTOR (list: New Applications)
//    DD       -> notes to Director       (list: In Process Applications)
//    Director -> notes to CMP            (list: In Process Applications)
//    CMP      -> sirf login + dashboard  (test complete)
const REGULATORS = [
  {
    name: 'AD',
    email: 'ad345@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0,
    listTab: 'New Applications',
    noteTo: 'DEPUTY DIRECTOR'
  },
  {
    name: 'DD',
    email: 'dd4@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0,
    listTab: 'In Process Applications',
    noteTo: 'Director'
  },
  {
    name: 'Director',
    email: 'dir3@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0,
    listTab: 'In Process Applications',
    noteTo: 'CMP'
  },
  {
    name: 'CMP',
    email: 'cmpgeneral@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0,
    listTab: 'In Process Applications',
    noteTo: '',
    loginOnly: true
  }
];

// 3) Noting / remark jo har role review ke waqt add karega.
const NOTE = 'Verified by automation.';

module.exports = { SCHEME_NAME, REGULATORS, NOTE };