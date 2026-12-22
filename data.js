// Sample day. All names are made up.
(function (root) {
  const PERIODS = [
    ['9-10', '09:00', '10:00'], ['10-11', '10:00', '11:00'], ['11-12', '11:00', '12:00'],
    ['12-1', '12:00', '13:00'], ['2-3', '14:00', '15:00'], ['3-4', '15:00', '16:00'], ['4-5', '16:00', '17:00']
  ].map(([label, start, end]) => ({ label, start, end }));

  const CLASSES = ['FY CS', 'SY CS', 'TY CS', 'SY IT'];
  const CLASSROOMS = ['Room 101', 'Room 102', 'Room 103', 'Room 104'];
  const LABS = ['Lab 1', 'Lab 2', 'Lab 3'];

  // teaches: class -> the subject this teacher takes for that class
  const TEACHERS = [
    { name: 'Patil', title: 'sir', teaches: { 'SY CS': 'DBMS', 'TY CS': 'DBMS', 'SY IT': 'DBMS' } },
    { name: 'Sharma', title: 'madam', teaches: { 'FY CS': 'Maths', 'SY CS': 'Maths', 'SY IT': 'Maths' } },
    { name: 'Kulkarni', title: 'sir', teaches: { 'FY CS': 'Programming', 'TY CS': 'Web Tech', 'SY IT': 'Web Tech' } },
    { name: 'Deshmukh', title: 'sir', teaches: { 'TY CS': 'DBMS', 'SY CS': 'Operating Systems', 'FY CS': 'Digital Electronics' } },
    { name: 'Joshi', title: 'madam', teaches: { 'SY CS': 'Java', 'SY IT': 'Java' } },
    { name: 'Iyer', title: 'madam', teaches: { 'TY CS': 'Networks', 'SY IT': 'Networks' } },
    { name: 'Khan', title: 'sir', teaches: { 'FY CS': 'English', 'SY CS': 'English', 'TY CS': 'English' } },
    { name: 'More', title: 'madam', teaches: { 'FY CS': 'Physics', 'TY CS': 'AI' } }
  ];

  // One row per period, columns in CLASSES order: [subject, teacher, room]
  const GRID = [
    [['Maths','Sharma','Room 101'], ['DBMS','Patil','Room 102'], ['Networks','Iyer','Room 103'], ['Java','Joshi','Room 104']],
    [['Programming Lab','Kulkarni','Lab 1'], ['Maths','Sharma','Room 102'], ['DBMS Lab','Patil','Lab 2'], ['Networks','Iyer','Room 104']],
    [['English','Khan','Room 101'], ['DBMS Lab','Patil','Lab 2'], ['Web Tech','Kulkarni','Room 103'], ['Maths','Sharma','Room 104']],
    [['Physics','More','Room 101'], ['Operating Systems','Deshmukh','Room 102'], ['DBMS','Patil','Room 103'], ['Java Lab','Joshi','Lab 1']],
    [['Digital Electronics','Deshmukh','Room 101'], ['Java','Joshi','Room 102'], ['AI Lab','More','Lab 3'], ['DBMS','Patil','Room 104']],
    [['Maths','Sharma','Room 101'], ['English','Khan','Room 102'], ['Networks','Iyer','Room 103'], ['Web Tech Lab','Kulkarni','Lab 2']],
    [['Programming Lab','Kulkarni','Lab 1'], ['Java Lab','Joshi','Lab 2'], ['AI Lab','More','Lab 3'], ['Networks','Iyer','Room 104']]
  ];

  const TIMETABLE = [];
  GRID.forEach((row, p) => row.forEach(([subject, teacher, room], c) => {
    TIMETABLE.push({ id: p + '-' + c, period: p, cls: CLASSES[c], subject, teacher, room, lab: subject.endsWith(' Lab') });
  }));

  const DATA = { PERIODS, CLASSES, CLASSROOMS, LABS, TEACHERS, TIMETABLE };
  if (typeof module !== 'undefined') module.exports = DATA; else root.DATA = DATA;
})(this);
