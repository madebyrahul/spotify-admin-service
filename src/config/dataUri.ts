import DataURIParser from "datauri/parser.js";
import path from "path"

const getBuffer = (file: any)=>{
    const extname = path.extname(file.originalname).toString()
    const parser = new DataURIParser()
    return parser.format(extname, file.buffer)
}

export default getBuffer