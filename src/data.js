/* =====================================================================
   Lift Maintenance Inspection - fixed document content
   ---------------------------------------------------------------------
   COMPANY   - taken from the Ascendtech business card.
   CHECKLIST - transcribed word for word from the printed "Check List of
               Monthly Maintenance Lift". Spelling, capitalisation,
               punctuation and order are kept exactly as printed
               (e.g. "opeartion", "incomong", "Switch,Pit") - do not
               "correct" them here, the report must match the form.
               `lines` holds the original line breaks for the rows that
               wrap onto two lines on the paper form.
   ===================================================================== */
(function (global) {
  'use strict';

  var COMPANY = {
    name: 'ASCENDTECH ELE & ELEVATOR',
    services: 'ERECTION · RENOVATION · MAINTENANCE',
    address: 'Under Gokuldham Apartment, Dediyasan Road, Mehsana, Gujarat, 384002',
    contacts: [
      { name: 'Keval Patel', phone: '85119 27432' },
      { name: 'C.A. Patel', phone: '97375 44648' }
    ],
    email: 'ascendtech.elevator@gmail.com'
  };

  var CHECKLIST_TITLE = 'Check List of Monthly Maintenance Lift';

  var CHECKLIST = [
    { text: 'Verify pulley & wire rope tension & its condition' },
    { text: 'Verify Doors Opening & Closing movement' },
    { text: 'Verify car and Counter guideshoe liner condition & Operation' },
    { text: 'Verify all Greasing & lubrication Point' },
    { text: 'Verify all gatelocks, car gateswitch, Safety Switch,Pit Switch' },
    { text: 'Verify all Limit Switches & Reed switches Operation and Position' },
    { text: 'Verify gearbox for oil leakage from casing & related sealant' },
    { text: "Verify lift machine condition and it's opeartion" },
    {
      text: 'Verify Brake setting & spring tension setting requirement for drum brake and related brake shoe condition',
      lines: ['Verify Brake setting & spring tension setting requirement for drum brake and', 'related brake shoe condition']
    },
    {
      text: 'Verify Electromagnet Condition of manual doors / Door Cam operation for Auto Door',
      lines: ['Verify Electromagnet Condition of manual doors / Door Cam operation for Auto', 'Door']
    },
    {
      text: 'Verify for all electrical equipments condition & connection that incomong feeding cables are completely tight & Correct phasing in controller/motor.',
      lines: ['Verify for all electrical equipments condition & connection that incomong feeding', 'cables are completely tight & Correct phasing in controller/motor.']
    },
    { text: 'Verify that earthing for electric motor is proper' },
    { text: 'verify ARD function(if applicable)' },
    { text: 'Verify microprocessor card & relay card condition' },
    { text: 'Verify All Equipments Cleaning' },
    { text: 'Verify Car Light/Fan/COP/LOP condition and operation.' },
    { text: 'Verify Emergency Alarm/Intercom/Fireman switch condition and operation.' },
    { text: 'Verify Overspeed Governor function' }
  ];

  var LMI = global.LMI = global.LMI || {};
  LMI.COMPANY = COMPANY;
  LMI.CHECKLIST_TITLE = CHECKLIST_TITLE;
  LMI.CHECKLIST = CHECKLIST;
})(typeof window !== 'undefined' ? window : globalThis);
