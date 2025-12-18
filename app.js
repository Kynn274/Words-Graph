(function(){
  const defaultData = {
    nodes: [ { data: { id: 'n1', label: 'Root family', type: 'family' } } ],
    edges: []
  }

  let graph = JSON.parse(JSON.stringify(defaultData))

  const cy = cytoscape({
    container: document.getElementById('cy'),
    elements: graph.nodes.concat(graph.edges),
    style: [
      { selector: 'node', style: { label: 'data(label)', 'text-valign': 'center', 'text-halign': 'center', color: '#fff', 'text-outline-width': 2, 'text-outline-color': '#111', 'font-size': 12 } },
      // family: small blue circle (match nodes with data.type === 'family')
      { selector: "node[type = 'family']", style: { shape: 'ellipse', 'background-color': '#2563eb', width: 40, height: 40 } },
      // node: large round red
      { selector: "node[type = 'node']", style: { shape: 'ellipse', 'background-color': '#ef4444', width: 60, height: 60 } },
      // example: rectangle
      { selector: "node[type = 'example']", style: { shape: 'roundrectangle', 'background-color': '#f97316', width: 80, height: 40 } },
      { selector: 'edge', style: { 'curve-style': 'bezier', 'target-arrow-shape': 'triangle', 'label': 'data(label)', 'font-size': 10 } },
      // synonyms: solid gray arrow
      { selector: "edge[type = 'synonym']", style: { 'line-color': '#6b7280', 'target-arrow-color': '#6b7280', 'line-style': 'solid' } },
      // antonyms: red dashed arrow (visual cue for opposite)
      { selector: "edge[type = 'antonym']", style: { 'line-color': '#dc2626', 'target-arrow-color': '#dc2626', 'line-style': 'dashed' } }
    ],
    layout: { name: 'cose' }
  })

  function refresh() {
    cy.elements().remove()
    cy.add(graph.nodes.concat(graph.edges))
    cy.layout({ name: 'cose' }).run()
  }

  // selection tracking
  let selectedElement = null
  cy.on('select', 'node, edge', (evt) => {
    selectedElement = evt.target
  })
  cy.on('unselect', 'node, edge', (evt) => {
    // if nothing selected, clear
    if (cy.$(':selected').length === 0) selectedElement = null
  })

  // Node form — single content field used for id and label
  document.getElementById('node-form').addEventListener('submit', (e)=>{
    e.preventDefault()
    let content = document.getElementById('node-content').value.trim()
    const type = document.getElementById('node-type').value
    if(!content) return alert('Nội dung (content) là bắt buộc')
    // use content as id/label; ensure unique id by appending suffix when needed
    let baseId = content.replace(/\s+/g,'_')
    let id = baseId
    let k = 1
    while(graph.nodes.find(n=>n.data.id===id)){
      id = baseId + '_' + k
      k++
    }
    const label = content
    graph.nodes.push({ data: { id, label, type } })

    // If family, allow selecting existing nodes to link as children
    if(type === 'family' && graph.nodes.length > 1){
      const existing = graph.nodes.filter(n=>n.data.id !== id).map(n=>n.data.id).join(', ')
      const pick = prompt('Nhập id các node con (cách nhau bằng dấu phẩy) từ danh sách: ' + existing, '')
      if(pick && pick.trim() !== ''){
        const ids = pick.split(',').map(s=>s.trim()).filter(Boolean)
        ids.forEach(chId => {
          if(graph.nodes.find(n=>n.data.id===chId)){
            const eid = 'e' + (graph.edges.length + 1)
            graph.edges.push({ data: { id: eid, source: id, target: chId, label: '' } })
          }
        })
      }
    }

    refresh()
    document.getElementById('node-content').value=''
  })

  // Edge form
  document.getElementById('edge-form').addEventListener('submit', (e)=>{
    e.preventDefault()
    const source = document.getElementById('edge-source').value.trim()
    const target = document.getElementById('edge-target').value.trim()
    const type = document.getElementById('edge-type').value || 'synonym'
    if(!source || !target) return alert('Source/target required')
    if(!graph.nodes.find(n=>n.data.id===source) || !graph.nodes.find(n=>n.data.id===target)) return alert('Source/Target node missing')
    const id = 'e'+(graph.edges.length+1)
    graph.edges.push({ data: { id, source, target, type } })
    refresh()
    document.getElementById('edge-source').value=''
    document.getElementById('edge-target').value=''
    document.getElementById('edge-type').value='synonym'
  })

  // Export JSON (download)
  document.getElementById('export-json').addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'graph.json'
    a.click()
    URL.revokeObjectURL(url)
  })

  // Save to localStorage
  document.getElementById('save-local').addEventListener('click', ()=>{
    localStorage.setItem('graph-data', JSON.stringify(graph))
    alert('Saved to localStorage')
  })

  // Load from localStorage
  document.getElementById('load-local').addEventListener('click', ()=>{
    const raw = localStorage.getItem('graph-data')
    if(!raw) return alert('No saved graph in localStorage')
    try{
      const parsed = JSON.parse(raw)
      graph = parsed
      refresh()
    }catch(err){ alert('Invalid data in storage') }
  })

  // Import from file
  document.getElementById('import-file').addEventListener('change', (ev)=>{
    const f = ev.target.files[0]
    if(!f) return
    const reader = new FileReader()
    reader.onload = function(){
      try{
        const parsed = JSON.parse(reader.result)
        if(!parsed.nodes || !parsed.edges) return alert('Invalid format: nodes/edges required')
        graph = parsed
        refresh()
        ev.target.value = ''
      }catch(err){ alert('Invalid JSON file') }
    }
    reader.readAsText(f)
  })

  // initial render
  refresh()

  // make nodes draggable and editable on double-click
  cy.on('tap', 'node', function(evt){
    const node = evt.target
    // show id/label on click in console for simplicity
    console.log('Node clicked:', node.data())
  })
  // Delete selected element (node or edge)
  function deleteSelected(){
    const sel = cy.$(':selected')
    if(!sel || sel.length === 0) return alert('No element selected')
    // remove from graph model
    sel.forEach(el => {
      const d = el.data()
      if(el.isNode && !el.isEdge()){
        // remove node and connected edges
        graph.nodes = graph.nodes.filter(n => n.data.id !== d.id)
        graph.edges = graph.edges.filter(e => e.data.source !== d.id && e.data.target !== d.id)
      } else {
        // edge
        graph.edges = graph.edges.filter(e => e.data.id !== d.id)
      }
    })
    refresh()
  }

  document.getElementById('delete-selected').addEventListener('click', deleteSelected)

  // Edit selected element
  document.getElementById('edit-selected').addEventListener('click', ()=>{
    const sel = cy.$(':selected')
    if(!sel || sel.length === 0) return alert('No element selected')
    const el = sel[0]
    const d = el.data()
    if(el.isNode && !el.isEdge()){
      const newLabel = prompt('Edit node label (empty = remove label):', d.label || '')
      const newType = prompt('Edit node type (family/node/example). Empty to remove type:', d.type || '')
      // update model
      const node = graph.nodes.find(n => n.data.id === d.id)
      if(node){
        if(newLabel === null) return // cancelled
        node.data.label = newLabel === '' ? undefined : newLabel
        if(newType === null) return
        node.data.type = newType === '' ? undefined : newType
      }
    } else {
      // edge: edit type
      const newType = prompt('Edit edge type (synonym/antonym):', d.type || 'synonym')
      const edge = graph.edges.find(e => e.data.id === d.id)
      if(edge){
        if(newType === null) return
        edge.data.type = (newType === '' ? 'synonym' : newType)
      }
    }
    refresh()
  })

  // Keyboard shortcuts: Delete to delete selection; Enter to submit forms
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Delete'){
      e.preventDefault()
      deleteSelected()
      return
    }
    if(e.key === 'Enter'){
      const active = document.activeElement
      // if focus is within node form inputs
      if(active && (active.id === 'node-content' || (active.form && active.form.id === 'node-form'))){
        e.preventDefault()
        document.getElementById('node-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        return
      }
      // if focus is within edge form inputs
      if(active && (active.id === 'edge-source' || active.id === 'edge-target' || active.id === 'edge-label' || (active.form && active.form.id === 'edge-form'))){
        e.preventDefault()
        document.getElementById('edge-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        return
      }
    }
  })

})();
