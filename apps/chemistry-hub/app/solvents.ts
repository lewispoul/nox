export type Solvent = {name:string;formula:string;polarity:number;bp:number;fp:number;vp:number;water:string};
export const solvents:Solvent[] = [
{name:"Hexane",formula:"C6H14",polarity:.009,bp:68.7,fp:-95,vp:124,water:"Immiscible"},
{name:"Heptane",formula:"C7H16",polarity:.012,bp:98.4,fp:-90.6,vp:35.5,water:"Immiscible"},
{name:"Toluene",formula:"C7H8",polarity:.099,bp:110.6,fp:-95,vp:22,water:"Immiscible"},
{name:"Diethyl ether",formula:"C4H10O",polarity:.117,bp:34.6,fp:-116.3,vp:442,water:"Slight"},{name:"MTBE",formula:"C5H12O",polarity:.124,bp:55.2,fp:-109,vp:245,water:"Slight"},
{name:"1,4-Dioxane",formula:"C4H8O2",polarity:.164,bp:101.1,fp:11.8,vp:29,water:"Miscible"},
{name:"THF",formula:"C4H8O",polarity:.207,bp:66,fp:-108.4,vp:143,water:"Miscible"},
{name:"Ethyl acetate",formula:"C4H8O2",polarity:.228,bp:77.1,fp:-83.6,vp:73,water:"Limited"},
{name:"Chloroform",formula:"CHCl3",polarity:.259,bp:61.2,fp:-63.5,vp:160,water:"Slight"},{name:"Dichloromethane",formula:"CH2Cl2",polarity:.309,bp:39.6,fp:-96.7,vp:350,water:"Slight"},
{name:"Acetone",formula:"C3H6O",polarity:.355,bp:56.1,fp:-94.7,vp:184.5,water:"Miscible"},
{name:"DMF",formula:"C3H7NO",polarity:.386,bp:153,fp:-60.4,vp:2.7,water:"Miscible"},
{name:"DMSO",formula:"C2H6OS",polarity:.444,bp:189,fp:18.5,vp:.42,water:"Miscible"},
{name:"Acetonitrile",formula:"C2H3N",polarity:.46,bp:81.6,fp:-43.8,vp:73,water:"Miscible"},{name:"2-Propanol",formula:"C3H8O",polarity:.546,bp:82.6,fp:-89.5,vp:33,water:"Miscible"},
{name:"Ethanol",formula:"C2H6O",polarity:.654,bp:78.4,fp:-114.1,vp:44,water:"Miscible"},
{name:"Methanol",formula:"CH4O",polarity:.762,bp:64.7,fp:-97.6,vp:97,water:"Miscible"},
{name:"Water",formula:"H2O",polarity:1,bp:100,fp:0,vp:17.5,water:"—"}
];
export const eluents=[
["Nonpolar","Hexanes / EtOAc","95:5 → 90:10","Start for lipophilic compounds"],
["General","Hexanes / EtOAc","80:20 → 70:30","Most common silica screening range"],
["Medium","Hexanes / EtOAc","50:50","For moderately polar compounds"],["Ether system","Petroleum ether / Et2O","90:10 → 70:30","Volatile alternative to EtOAc"],
["Polar","DCM / MeOH","99:1 → 95:5","Increase MeOH cautiously on silica"],
["Basic","DCM / MeOH / Et3N","95:5:1","Starting point for stubborn amines"],
["Acidic","Hexanes / EtOAc + AcOH","70:30 + 1%","Starting point for acidic analytes"],
["Green option","Heptane / EtOAc","90:10 → 70:30","Often substitutes for hexanes"],
] as const;