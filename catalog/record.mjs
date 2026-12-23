/** The one shape every source returns. A source only fills in what it knows. */
export const createRecord = (known) => ({
  franchise: null, // a name from franchises.mjs
  number: null, // on the box
  itemNo: null, // Funko's own product number
  name: '',
  series: null,
  line: 'Pop',
  size: null, // only when it is bigger than usual
  finish: null,
  chaseFinish: null, // for a chase, what it looks like
  exclusive: null,
  year: null,
  preorder: null, // null means the source does not sell it, so cannot say
  price: null, // { amount, currency }, when it can be bought today
  images: [],
  url: null,
  from: 'shop', // shop, funko or wiki: how far the merge trusts it
  premium: false, // Funko's larger line, which reuses the names of older Pops
  onlyVersion: false,
  sharedNumber: false, // the wiki lists different figures under this box number
  ...known,
});
