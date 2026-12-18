//Subscribed APIS as lowercased
export const APIS = [
  {
    name: 'legalentity',
    version: '2.0',
  },
  {
    name: 'case-data',
    version: '13.1',
  },
  {
    name: 'supportmanagement',
    version: '14.8',
  },
  {
    name: 'webmessagecollector',
    version: '5.1',
  },
  {
    name: 'casestatus',
    version: '4.3',
  },
  {
    name: 'partyassets',
    version: '6.10',
  },
  {
    name: 'jsonschema',
    version: '1.0',
  },
  {
    name: 'contactsettings',
    version: '2.0',
  },
  {
    name: 'citizen',
    version: '3.0',
  },
  {
    name: 'messaging',
    version: '7.11',
  },
  {
    name: 'invoices',
    version: '9.5',
  },
  {
    name: 'employee',
    version: '2.0',
  },
  {
    name: 'simulatorserver',
    version: '2.0',
  },
  {
    name: 'myrepresentatives',
    version: '4.4',
  },
  {
    name: 'relations',
    version: '1.1',
  },
  {
    name: 'byggrintegrator',
    version: '2.5',
  },
  {
    name: 'eventlog',
    version: '2.3',
  },
] as const;

export const getApiBase = (name: string) => {
  const api = APIS.find(api => api.name === name);
  return `${api?.name}/${api?.version}`;
};
