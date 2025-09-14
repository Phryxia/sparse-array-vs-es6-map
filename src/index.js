const benchmarkMethods = {
  'Sparse Array': {
    setup: (keyRange) => new Array(keyRange),
    set: (ds, key, value) => {
      ds[key] = value
    },
    get: (ds, key) => ds[key],
    delete: (ds, key) => {
      delete ds[key]
    },
    has: (ds, key) => key in ds,
    color: '#FF6384',
  },

  'ES Map': {
    setup: () => new Map(),
    set: (ds, key, value) => ds.set(key, value),
    get: (ds, key) => ds.get(key),
    delete: (ds, key) => ds.delete(key),
    has: (ds, key) => ds.has(key),
    color: '#36A2EB',
  },
}

function generateSparsityTestData(dataSize, keyRange) {
  const keys = []
  const values = []

  while (keys.length < dataSize) {
    const key = Math.floor(Math.random() * keyRange)
    keys.push(key)
    values.push(key)
  }

  return { keys, values }
}

async function runSingleBenchmark(method, keys, values, operation, keyRange) {
  const ds = method.setup(keyRange)

  if (operation !== 'set') {
    for (let i = 0; i < keys.length; i++) {
      method.set(ds, keys[i], values[i])
    }
  }

  const start = performance.now()

  switch (operation) {
    case 'set':
      for (let i = 0; i < keys.length; i++) {
        method.set(ds, keys[i], values[i])
      }
      break

    case 'get':
      for (let i = 0; i < keys.length; i++) {
        method.get(ds, keys[i])
      }
      break

    case 'delete':
      for (let i = 0; i < keys.length; i++) {
        method.delete(ds, keys[i])
      }
      break

    case 'has':
      for (let i = 0; i < keys.length; i++) {
        method.has(ds, keys[i])
      }
      break
  }

  return performance.now() - start
}

function generateSparsityValues(minSparsity, maxSparsity, testPoints) {
  const values = []
  const step = (maxSparsity - minSparsity) / (testPoints - 1)

  for (let sparsity = minSparsity; sparsity <= maxSparsity; sparsity += step) {
    values.push(sparsity)
  }

  return values
}

async function runBenchmark() {
  const runBtn = document.getElementById('runBtn')
  const progressContainer = document.getElementById('progressContainer')
  const progressBar = document.getElementById('progressBar')
  const status = document.getElementById('status')

  runBtn.disabled = true
  progressContainer.style.display = 'block'

  const dataSize = parseInt(document.getElementById('dataSize').value)
  const minSparsity = parseFloat(document.getElementById('minSparsity').value)
  const maxSparsity = parseFloat(document.getElementById('maxSparsity').value)
  const testPoints = parseInt(document.getElementById('testPoints').value)
  const iterations = parseInt(document.getElementById('iterations').value)

  const sparsityValues = generateSparsityValues(
    minSparsity,
    maxSparsity,
    testPoints,
  )
  const operations = ['set', 'get', 'has', 'delete']
  const methodNames = Object.keys(benchmarkMethods)

  const totalTests =
    sparsityValues.length * operations.length * methodNames.length * iterations
  let completedTests = 0

  const results = {}

  for (const operation of operations) {
    results[operation] = {}
    for (const methodName of methodNames) {
      results[operation][methodName] = {
        sparsity: [],
        throughput: [],
      }
    }
  }

  for (const sparsity of sparsityValues) {
    status.textContent = `Running on sparsity ${sparsity.toFixed(3)}...`

    const keyRange = Math.floor(dataSize / sparsity)
    const { keys, values } = generateSparsityTestData(dataSize, keyRange)

    for (const operation of operations) {
      for (const methodName of methodNames) {
        const method = benchmarkMethods[methodName]
        const times = []

        for (let iter = 0; iter < iterations; iter++) {
          window.gc?.()

          // Not to block UI thread
          if (iter % 10 === 0) {
            await new Promise((resolve) => setTimeout(resolve, 0))
          }

          const time = await runSingleBenchmark(
            method,
            keys,
            values,
            operation,
            keyRange,
          )
          times.push(time)

          completedTests++
          progressBar.style.width = `${(completedTests / totalTests) * 100}%`
        }

        const avgTime = times.reduce((a, b) => a + b) / times.length
        const throughput = 1000 / avgTime

        results[operation][methodName].sparsity.push(sparsity)
        results[operation][methodName].throughput.push(throughput)
      }
    }
  }

  displayResults(results)
  generateSummary(results)

  progressContainer.style.display = 'none'
  status.textContent = 'Complete!'
  runBtn.disabled = false
}

function displayResults(results) {
  const chartsContainer = document.getElementById('chartsContainer')
  chartsContainer.innerHTML = ''

  const operations = Object.keys(results)

  operations.forEach((operation) => {
    const chartWrapper = document.createElement('div')
    chartWrapper.className = 'chart-wrapper'

    const title = document.createElement('div')
    title.className = 'chart-title'
    title.textContent = `${operation.toUpperCase()} Performance`
    chartWrapper.appendChild(title)

    const canvas = document.createElement('canvas')
    canvas.id = `chart-${operation}`
    chartWrapper.appendChild(canvas)

    chartsContainer.appendChild(chartWrapper)

    // Chart
    const ctx = canvas.getContext('2d')

    const datasets = Object.keys(benchmarkMethods).map((methodName) => ({
      label: methodName,
      data: results[operation][methodName].sparsity.map((sparsity, i) => ({
        x: sparsity,
        y: results[operation][methodName].throughput[i],
      })),
      borderColor: benchmarkMethods[methodName].color,
      backgroundColor: benchmarkMethods[methodName].color + '20',
      fill: false,
      tension: 0.1,
    }))

    new Chart(ctx, {
      type: 'line',
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: 'linear',
            title: {
              display: true,
              text: 'Sparsity (number of actual used keys / possible number of keys)',
              color: '#e0e0e0',
            },
            ticks: {
              color: '#e0e0e0',
            },
            grid: {
              color: '#444',
            },
          },
          y: {
            title: {
              display: true,
              text: 'Throughput (op/s)',
              color: '#e0e0e0',
            },
            ticks: {
              color: '#e0e0e0',
            },
            grid: {
              color: '#444',
            },
          },
        },
        plugins: {
          legend: {
            labels: {
              color: '#e0e0e0',
            },
          },
        },
      },
    })
  })
}

function generateSummary(results) {
  const summary = document.getElementById('summary')
  summary.style.display = 'block'

  let summaryHTML = '<h3>Summary</h3>'

  Object.keys(results).forEach((operation) => {
    summaryHTML += `<div class="summary-item">`
    summaryHTML += `<strong>${operation.toUpperCase()}</strong><br>`

    const sparseArrayData = results[operation]['Sparse Array']
    const mapData = results[operation]['ES Map']

    let sparseArrayWins = 0
    let mapWins = 0

    for (let i = 0; i < sparseArrayData.throughput.length; i++) {
      if (sparseArrayData.throughput[i] > mapData.throughput[i]) {
        sparseArrayWins++
      } else {
        mapWins++
      }
    }

    const totalTests = sparseArrayData.throughput.length
    const sparseArrayWinRate = ((sparseArrayWins / totalTests) * 100).toFixed(1)
    const mapWinRate = ((mapWins / totalTests) * 100).toFixed(1)

    const avgSparseArrayThroughput =
      sparseArrayData.throughput.reduce((a, b) => a + b) /
      sparseArrayData.throughput.length
    const avgMapThroughput =
      mapData.throughput.reduce((a, b) => a + b) / mapData.throughput.length

    summaryHTML += `• Sparse Array win rate: ${sparseArrayWinRate}%, ES Map win rate: ${mapWinRate}%<br>`
    summaryHTML += `• Average throughput - Sparse Array: ${avgSparseArrayThroughput.toFixed(0)}/s, ES Map: ${avgMapThroughput.toFixed(0)}/s<br>`

    if (avgSparseArrayThroughput > avgMapThroughput) {
      const ratio = (avgSparseArrayThroughput / avgMapThroughput).toFixed(2)
      summaryHTML += `• Sparse Array is faster by an average of ${ratio}x`
    } else {
      const ratio = (avgMapThroughput / avgSparseArrayThroughput).toFixed(2)
      summaryHTML += `• ES Map is faster by an average of ${ratio}x`
    }

    summaryHTML += `</div>`
  })

  summary.innerHTML = summaryHTML
}
