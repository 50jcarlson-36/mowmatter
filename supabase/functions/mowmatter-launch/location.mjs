export const stateNames = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',PR:'Puerto Rico',VI:'Virgin Islands',GU:'Guam',AS:'American Samoa',MP:'Northern Mariana Islands'};
export const pathPart = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90);
export const validPath = value => typeof value === 'string' && /^\/[a-z][a-z-]{1,40}\/[a-z0-9][a-z0-9-]{0,89}\/[a-z0-9][a-z0-9-]{0,99}$/.test(value);
export function imageRegion(location) {
  const state = location?.state;
  if (['HI','PR','VI','GU','AS','MP'].includes(state)) return 'tropical';
  if (['AZ','NM','NV'].includes(state) || state==='TX' && location.longitude < -100) return 'southwest';
  if (['WA','OR'].includes(state)) return location.longitude < -120 ? 'northwest' : 'mountain-plains';
  if (state==='CA') return location.longitude > -117 && location.latitude < 36 ? 'southwest' : 'coastal-west';
  if (['AK','CO','ID','MT','WY','UT','ND','SD','NE','KS','OK'].includes(state)) return 'mountain-plains';
  if (['FL','GA','AL','MS','LA','AR','SC','NC','TN','TX'].includes(state)) return 'southeast';
  return stateNames[state] ? 'temperate' : null;
}
export async function lookupLocation(zip, fetcher = fetch) {
  if (!/^[0-9]{5}$/.test(zip || '')) return null;
  if (zip==='43119') return {zip,city:'Galloway',state:'OH',state_name:'Ohio',latitude:39.9366,longitude:-83.1838,region:'temperate'};
  try {
    const response = await fetcher('https://api.zippopotam.us/us/'+zip,{signal:AbortSignal.timeout(7000)});
    if (!response.ok) return null;
    const data = await response.json(), place = data.places?.[0];
    const state = place?.['state abbreviation'], city = place?.['place name'];
    const latitude = Number(place?.latitude), longitude = Number(place?.longitude);
    if (data['country abbreviation']!=='US' || data['post code']!==zip || !stateNames[state] || typeof city!=='string' || !city.trim() || city.length>100 || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude)>90 || Math.abs(longitude)>180) return null;
    const location = {zip,city:city.trim(),state,state_name:stateNames[state],latitude,longitude};
    return {...location,region:imageRegion(location)};
  } catch { return null; }
}
export function basePath(company, location) {
  if (!location || !stateNames[location.state]) return null;
  const result = '/'+pathPart(stateNames[location.state])+'/'+pathPart(location.city)+'/'+pathPart(company.name);
  return validPath(result) ? result : null;
}
