import * as dotenv from "dotenv";
import Groq from "groq-sdk";
import { ChatCompletionMessageParam } from "groq-sdk/resources/chat.js";
import pg from "pg"


dotenv.config();

const { Pool } = pg
const connectionString = process.env.DATABASE_URL

const pool = new Pool({
    connectionString
})

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

const createTable = async () => {


    await pool.query(`CREATE TABLE IF NOT EXISTS expenses(
        id SERIAL PRIMARY KEY,
        amount NUMERIC NOT NULL,
        category TEXT NOT NULL,
        note TEXT,
        date DATE NOT NULL
        )`)

}

const addExpense = async ({amount, category, note, date }: {amount: number, category: string, note?: string, date: string}) => {

    const text = "INSERT INTO expenses (amount, category, note, date) VALUES ($1, $2, $3, $4) RETURNING id, amount::float AS amount, category, note, date::text AS date"
    const values = [amount, category, note, date]
    const res = await pool.query(text, values)
    return res.rows[0]

}

const getExpenses = async ({from , to}:{from: string, to: string}) => {
    const totalAmount = "SELECT COALESCE(SUM(amount), 0)::float AS total FROM expenses WHERE date  BETWEEN $1 AND $2"
    const value = [from, to]
    const listText = "SELECT id, amount::float AS amount, category, note, date::text AS date FROM expenses WHERE date BETWEEN $1 AND $2"
    const totalList = await pool.query(listText, value)
    const totalAmo = await pool.query(totalAmount, value)
    return {
        expenses: totalList.rows,
        total: totalAmo.rows[0].total
    }


}

const toolRegistry = {
    getExpenses,
    addExpense
}


const tools = [
    {
        "type": "function",
        "function": {
            "name": "getExpenses",
            "description": "Do dates ke beech ke kharche aur total laata hai",
            "parameters": {
                "type": "object",
                "properties": {
                    "from": {
                        "type": "string", "description": "starting date , YYYY-MM-DD"
                    },
                    "to": {

                        "type": "string", "description": "end date , YYYY-MM-DD"
                    }


                },
                required: ["from", "to"]

            }
        }
    },
    {
        "type":"function",
        "function":{
            "name":"addExpense",
            "description":"this function helps to add expenses in data base",
            "parameters":{
                "type":"object",
                "properties":{
                    "amount":{
                        "type":"number",
                        "description":"enter expenses amount"
                    },
                    "category":{
                        "type":"string",
                        "description":"enter categorys of expenses",
                        "enum":[ "food", "travel", "bills", "shopping", "other" ]
                    },
                    "note":{
                        "type":"string",
                        "description":"this field is optional"
                    },
                    "date":{
                        "type":"string",
                        "description":"enter  date in YYYY-MM-DD in formate "
                    }
                },
                required:["amount","category","date"]
            }
        }
    }
]


const formatDate = (date: Date) => {
    const yyyy = date.getFullYear()
    const mm = String(date.getMonth() + 1).padStart(2, '0')
    const dd = String(date.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
}



const runAgent = async(userMessage: string)=>{
    const today = new Date();

const dayNames = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday",]
const weekName = dayNames[today.getDay()]
const formattedDate = formatDate(today)
const daysSinceMonday = (today.getDay() + 6) % 7
const monday = new Date(today)
monday.setDate(today.getDate() - daysSinceMonday)

const sunday = new Date(monday)
sunday.setDate(monday.getDate() + 6)


       const messages : ChatCompletionMessageParam[] = [
         {
            role:"system",
            content:`Tum ek expense tracker assistant ho. Aaj ${weekName}, ${formattedDate} hai.
Hafta Monday se Sunday tak hota hai. Is hafte ka matlab: ${formatDate(monday)} se ${formatDate(sunday)} tak. User date na bataye to aaj ki date use karo.`
        },
        {
            role:"user",
            content : userMessage
        },
       
    
    ]

         const response = await groq.chat.completions.create({
              model: process.env.AI_MODEL!,
              messages : messages,
            tools
        })
        


    const toolCalls = response.choices[0].message.tool_calls

    if (toolCalls) {
        // AI ka order history mein
        messages.push(response.choices[0].message)

        // har tool call chalao aur uska result history mein daalo
        for (const toolCall of toolCalls) {
            const toolFunctionName = toolCall.function.name
            const parsedToolFunctionArgument = JSON.parse(toolCall.function.arguments)
            const fn = toolRegistry[toolFunctionName as keyof typeof toolRegistry]

            const result = await fn(parsedToolFunctionArgument)

            messages.push({
                role: "tool",
                tool_call_id: toolCall.id,
                content: JSON.stringify(result)
            })
        }

        // poori history ke saath AI se final jawab
        const finalResponse = await groq.chat.completions.create({
            model: process.env.AI_MODEL!,
            messages: messages,
            tools
        })

        return finalResponse.choices[0].message.content
    }

    return response.choices[0].message.content
   
}

const main = async () => {
    try {
        await createTable()
        // await addExpense(200, "food", "lunch", "2026-12-01")
const reply = await runAgent("kal ke date  batao")
    
console.log(reply)

    } catch (error) {
        console.log(error)
    }
}

main().finally(() => pool.end())