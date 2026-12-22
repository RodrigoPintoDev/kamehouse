/** The one shape every source returns. A source only fills in what it knows. */
export const createRecord = (known) => ({
  franchise: null, // a name from franchises.mjs
  number: null, // on the box
  itemNo: null, // Funko's own product number
  name: '',
  series: null,
  line: 'Pop',
  finish: null,
  exclusive: null,
  year: null,
  preorder: null, // null means the source does not sell it, so cannot say
  images: [],
  url: null,
  from: 'shop', // shop, funko or wiki: how far the merge trusts it
  onlyVersion: false,
  ...known,
});
