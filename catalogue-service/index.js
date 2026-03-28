const express = require('express')
const app= express()

app.use(express.json())
let tools = [
	{id: 1, name:"Perceuse-visseuse", categorie:"Perceuses",price:15, stock:10},
	{id: 2, name:"Perceuse à percussion", categorie:"Perceuses",price: 25, stock:5},
	{id: 3, name:"Marteau électrique", categorie:"Marteaux", price:5, stock:50},
	{id: 4, name:"Pouceuse en or massif", categorie:"Ponceuses", price: 500, stock:2},
]
app.get('/api/tools', (req, res) => {
	res.json(tools)
})
app.get('/api/tools/:id', (req,res) => {
	const tool = tools.find(o=> o.id ===parseInt(req.params.id))
	if (!tool) return res.status(404).json({error: 'Not found'})
	res.json(tool)
})
app.get('/api/health', (req,res) => {
	res.json({ status:'OK'})
})
app.listen(8081, ()=>{
	console.log('Server launch on port 8081')
})
