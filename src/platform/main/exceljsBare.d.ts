// The ready-made bundle has no types of its own; it is the same library.
declare module 'exceljs/dist/exceljs.bare.min.js' {
  import Excel from 'exceljs';
  export default Excel;
}
