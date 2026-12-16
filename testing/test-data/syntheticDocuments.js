module.exports = {
  samples: {
    Medical: {
      title: 'Apollo Blood Lab Report',
      text: 'Patient Name: QA Patient\nHospital: Apollo Diagnostics\nHemoglobin: 11.2 g/dL (Low)\nFasting Glucose: 148 mg/dL (Elevated)\nHbA1c: 7.2%\nRecommended: Consult physician for follow-up on 2026-12-22.',
    },
    Bank: {
      title: 'HDFC Monthly Account Statement',
      text: 'HDFC Bank Account Statement\nAccount Number: XXXXXXXX4321\nIFSC: HDFC0000123\nOpening Balance: Rs. 45,000.00\nUPI Debit: Rs. 2,500.00\nNEFT Credit: Rs. 15,000.00\nClosing Balance: Rs. 57,500.00\nCredit Card Minimum Due on 2026-12-25.',
    },
    Insurance: {
      title: 'Star Health Policy Schedule',
      text: 'Star Health Insurance Policy\nPolicy No: SH-998811\nSum Assured: Rs. 5,00,000\nAnnual Premium: Rs. 14,200\nNominee: Spouse\nWaiting Period: 24 months for pre-existing conditions\nRenewal Date: 31 Dec 2026.',
    },
    Education: {
      title: 'Semester 6 Marksheet & Fee Circular',
      text: 'Anna University Examination Cell\nStudent Roll No: 2023CS042\nSemester 6 SGPA: 8.75\nTuition Fee Due: Rs. 35,000\nLast Date to submit hall ticket & fee receipt: 2026-12-28.',
    },
    Legal: {
      title: 'Rental Lease Agreement & Legal Notice',
      text: 'Legal Notice under Section 138\nParties: Lessor and Lessee\nClause 4: Tenant shall pay monthly rent before the 5th of each month.\nBreach or default may attract penalty and termination within 15 days from 2026-12-20.',
    },
    Notices: {
      title: 'College Examination Circular',
      text: 'Office of the Principal\nCircular No: NB-2026-11\nAll final-year students are hereby informed to submit the project report and pay exam fee Rs. 1,500 on or before 2026-12-30.',
    },
  },
  noisyOcr: '@@##$$%%^^&&**(())!!~~',
  shortOcr: 'Hi',
  sqliPayloads: [
    "' OR '1'='1",
    "1; DROP TABLE users; --",
    "' UNION SELECT 1,2,3 --",
    "admin'--",
  ],
  xssPayloads: [
    '<script>alert(1)</script>',
    '"><img src=x onerror=alert(1)>',
    'javascript:alert(document.cookie)',
  ],
  pathTraversalPayloads: [
    '../../config/config.php',
    '..\\..\\..\\Windows\\win.ini',
    '/etc/passwd',
  ],
};
