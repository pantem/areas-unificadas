const XLSX = require('xlsx');

// Create a workbook
const wb = XLSX.utils.book_new();

// Create a worksheet with some data
const ws_data = [
  ['inmueble_id', 'areaA', 'areaB', 'areaC'],
  ['INM001', 100, 200, 150],
  ['INM002', 120, 180, 160],
  ['INM003', 90, 210, 140],
  ['INM004', 110, 190, 155],
  ['INM005', 130, 170, 145]
];

const ws = XLSX.utils.aoa_to_sheet(ws_data);

// Add the worksheet to the workbook
XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

// Write the workbook to a file
XLSX.writeFile(wb, 'test.xlsx');

console.log('Test Excel file created: test.xlsx');