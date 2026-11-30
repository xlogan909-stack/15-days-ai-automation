import * as dotenv from "dotenv";
import Groq from "groq-sdk";
import type { ChatCompletionMessageParam } from "groq-sdk/resources/chat/completions";

dotenv.config();

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

const getWeatherData =  (city: string) =>{
    return `The weather in ${city} is sunny with a high of 25°C.`;
}

// const calculateNumbers = ( expression : string )=>{

//     const result = eval(expression);
//     return result;

// }

// const tools = [
//     {
//         type: "function",
//          "function": {
//             name :"getWeatherData",
//             description:"Get current weather for a location",
//               parameters:{
//             type: "object",
//             properties: {
//                 city:{ 
//                     type: "string", description: "...."
//                 },
               
//             },
//              required: ["city"]
//          }
//          },
       
//     },
//     {
//         type: "function",
//         "function": {
//             name: "calculateNumbers",
//             description : "calculate nummbers",
//             parameters: {
//                 type: "object",
//                 properties:{
//                     expression :{
//                         type:"string", description:"...."
//                     }
//                 },
//                 required:["expression"]
//             }
//         }
//     }
// ]

// const runAgent = async (userMessage : string) =>{
// try {

//     const messages = [
//     {
//           role: "user", content: userMessage
//     }
// ]
// const response = await client.chat.completions.create({
//      model: process.env.AI_MODEL!,
//      messages: messages,
//      tools: tools

// })



// console.log(response.choices[0].message.tool_calls[0].function.name)

// const fnName = JSON.parse(response.choices[0].message.tool_calls[0].function.name)
// const fnArgument = JSON.parse(response.choices[0].message.tool_calls[0].function.arguments)

// if(fnName === "getWeatherData"){
//     getWeatherData(fnArgument.city)
// }



    
// } catch (error) {
//     console.log(error)
// }
// }

// runAgent("whats the weather in bangalore")

const tools = [
    {
        "type": "function",
        "function": {
            "name":"getWeatherData",
            "description":"Get current weather for a location",
            "parameters": {
                "type": "object",
                "properties":{
                    "city":{
                        "type": "string", "description": "get weather data, e.g.  mumbai "

                    }
                
                },
                required:["city"]
            }
        }
    }
]

const runAgent = async (userMessage:string) => {

    try {
        const messages : ChatCompletionMessageParam[] = [{
            role:"user",
            content : userMessage
        }]

        const response = await client.chat.completions.create({
              model: process.env.AI_MODEL!,
              messages : messages,
            tools
        })
    
        if (response.choices[0].message.tool_calls){

            const functionName = response.choices[0].message.tool_calls?.[0].function?.name
const functionArgument = response.choices[0].message.tool_calls?.[0].function?.arguments

const convertingTextToObject = JSON.parse(functionArgument || "{}")

        if(functionName === "getWeatherData"){
         const result = getWeatherData(convertingTextToObject.city)
         messages.push(response.choices[0].message , {
            role: "tool",
            tool_call_id: response.choices[0].message.tool_calls[0].id,
            content: result
         })

         const finalRespones = await client.chat.completions.create({
            model: process.env.AI_MODEL!,
              messages : messages,
         })
        
         console.log(finalRespones.choices[0].message.content)
return finalRespones

        }

        
        }


        return console.log(response.choices[0].message.content)

    } 


    catch (error) {
        console.log(error)
    }
}



runAgent("hi")