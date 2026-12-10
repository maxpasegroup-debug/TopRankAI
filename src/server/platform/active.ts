import {getDreamBook} from "./studio-dreams";
export async function getActiveExam(userId:string){return (await getDreamBook(userId)).active?.target ?? null;}
