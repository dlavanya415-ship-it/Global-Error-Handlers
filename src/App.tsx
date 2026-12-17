import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderTree,
  Play,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Trash2,
} from 'lucide-react';
import { PROJECT_FILES, type ProjectFile } from './data/projectManifest';
import {
  INITIAL_PRODUCTS,
  executeCreateProduct,
  executeGetProduct,
  executeSearchProducts,
  executeUnexpectedException,
  type ExecutionResult,
  type LogbackEntry,
  type ProductItem,
} from './utils/catalogEngine';

type EndpointTab = 'get-id' | 'search' | 'create' | 'fault-500';
type WorkspaceSection = 'sandbox' | 'source' | 'matrix';

interface PresetCase {
  label: string;
  tab: EndpointTab;
  value: string;
  expectedStatus: string;
}

const PRESET_CASES: PresetCase[] = [
  { label: 'Valid lookup (id=1)', tab: 'get-id', value: '1', expectedStatus: '200 OK' },
  { label: 'Missing product (id=999)', tab: 'get-id', value: '999', expectedStatus: '404 Not Found' },
  { label: 'Non-numeric ID (abc)', tab: 'get-id', value: 'abc', expectedStatus: '400 Bad Request' },
  { label: 'Zero or negative (-42)', tab: 'get-id', value: '-42', expectedStatus: '400 Bad Request' },
  { label: 'Valid search (Mechanical)', tab: 'search', value: 'Mechanical', expectedStatus: '200 OK' },
  { label: 'CR/LF log injection', tab: 'search', value: 'keyboard\r\nINFO Forged log', expectedStatus: '400 Bad Request' },
  { label: 'HTML angle brackets', tab: 'search', value: '<script>alert(1)</script>', expectedStatus: '400 Bad Request' },
  { label: 'Exceeds max length (81 chars)', tab: 'search', value: 'a'.repeat(81), expectedStatus: '400 Bad Request' },
  {
    label: 'Valid product creation',
    tab: 'create',
    value: JSON.stringify(
      { sku: 'DOCK-USB4', name: 'USB4 Studio Dock', price: '219.99', category: 'Accessories' },
      null,
      2
    ),
    expectedStatus: '201 Created',
  },
  {
    label: 'Malformed JSON payload',
    tab: 'create',
    value: '{ "sku": "KB-01", ',
    expectedStatus: '400 Bad Request',
  },
  {
    label: 'Unexpected server exception',
    tab: 'fault-500',
    value: '',
    expectedStatus: '500 Internal Error',
  },
];

const TEST_MATRIX = [
  {
    rule: 'Valid numeric ID & existing product',
    validator: 'InputValidator.requireValidPositiveId',
    httpStatus: '200 OK',
    errorCode: '—',
    logLevel: 'INFO',
    testMethod: 'getProductById_validId_returnsProduct',
  },
  {
    rule: 'Missing resource lookup',
    validator: 'ProductService.findById -> ProductNotFoundException',
    httpStatus: '404 Not Found',
    errorCode: 'PRODUCT_NOT_FOUND',
    logLevel: 'WARN',
    testMethod: 'getProductById_missingProduct_returns404StructuredError',
  },
  {
    rule: 'Null, blank, non-numeric, <= 0, or leading-zero ID',
    validator: 'InputValidator.requireValidPositiveId',
    httpStatus: '400 Bad Request',
    errorCode: 'INVALID_INPUT',
    logLevel: 'WARN',
    testMethod: 'getProductById_invalidNumericId_returns400',
  },
  {
    rule: 'CR/LF injection (\\r or \\n)',
    validator: 'InputValidator.requireBaseSafety',
    httpStatus: '400 Bad Request',
    errorCode: 'INVALID_INPUT',
    logLevel: 'WARN',
    testMethod: 'searchProducts_crLfInjection_returns400',
  },
  {
    rule: 'HTML angle brackets (< or >)',
    validator: 'InputValidator.requireBaseSafety',
    httpStatus: '400 Bad Request',
    errorCode: 'INVALID_INPUT',
    logLevel: 'WARN',
    testMethod: 'searchProducts_htmlAngleBrackets_returns400',
  },
  {
    rule: 'Max length bound exceeded',
    validator: 'InputValidator.requireSafeText / requireValidSku',
    httpStatus: '400 Bad Request',
    errorCode: 'INVALID_INPUT',
    logLevel: 'WARN',
    testMethod: 'searchProducts_exceedsMaxLength_returns400',
  },
  {
    rule: 'Malformed JSON request body',
    validator: 'GlobalExceptionHandler.handleMalformedJson',
    httpStatus: '400 Bad Request',
    errorCode: 'MALFORMED_REQUEST',
    logLevel: 'WARN',
    testMethod: 'createProduct_malformedJson_returns400',
  },
  {
    rule: 'Unhandled RuntimeException (stack trace suppressed in HTTP)',
    validator: 'GlobalExceptionHandler.handleUnexpectedException',
    httpStatus: '500 Internal Error',
    errorCode: 'INTERNAL_ERROR',
    logLevel: 'ERROR',
    testMethod: 'getProductById_unexpectedException_returns500WithoutStackTrace',
  },
];

const FILE_GROUPS: ProjectFile['group'][] = [
  'Advice & Validation',
  'Controller & Service',
  'Domain & Exceptions',
  'Resources',
  'Automated Tests',
  'Build & Docs',
];

function statusTone(status: number): string {
  if (status >= 200 && status < 300) {
    return 'text-emerald-700';
  }
  if (status >= 400 && status < 500) {
    return 'text-amber-700';
  }
  return 'text-red-700';
}

function logLevelTone(level: LogbackEntry['level']): string {
  if (level === 'ERROR') {
    return 'text-red-400';
  }
  if (level === 'WARN') {
    return 'text-amber-300';
  }
  return 'text-emerald-400';
}

export default function App() {
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('sandbox');
  const [activeTab, setActiveTab] = useState<EndpointTab>('get-id');

  const [catalog, setCatalog] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [idInput, setIdInput] = useState('1');
  const [searchInput, setSearchInput] = useState('Mechanical');
  const [createJsonInput, setCreateJsonInput] = useState(
    JSON.stringify(
      { sku: 'DOCK-USB4', name: 'USB4 Studio Dock', price: '219.99', category: 'Accessories' },
      null,
      2
    )
  );

  const [lastResult, setLastResult] = useState<ExecutionResult>(() =>
    executeGetProduct('1', INITIAL_PRODUCTS)
  );
  const [logEntries, setLogEntries] = useState<LogbackEntry[]>(() => [
    executeGetProduct('1', INITIAL_PRODUCTS).logEntry,
  ]);

  const [selectedFilePath, setSelectedFilePath] = useState<string>(PROJECT_FILES[0].path);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedFile = useMemo(
    () => PROJECT_FILES.find((f) => f.path === selectedFilePath) ?? PROJECT_FILES[0],
    [selectedFilePath]
  );

  function appendResult(result: ExecutionResult) {
    setLastResult(result);
    setLogEntries((prev) => [result.logEntry, ...prev].slice(0, 25));
  }

  function handleRunRequest(tabOverride?: EndpointTab, valueOverride?: string) {
    const targetTab = tabOverride ?? activeTab;

    if (targetTab === 'get-id') {
      const val = valueOverride !== undefined ? valueOverride : idInput;
      appendResult(executeGetProduct(val, catalog));
      return;
    }

    if (targetTab === 'search') {
      const val = valueOverride !== undefined ? valueOverride : searchInput;
      appendResult(executeSearchProducts(val, catalog));
      return;
    }

    if (targetTab === 'create') {
      const val = valueOverride !== undefined ? valueOverride : createJsonInput;
      const { result, created } = executeCreateProduct(val, catalog);
      if (created) {
        setCatalog((prev) => [...prev, created]);
      }
      appendResult(result);
      return;
    }

    appendResult(executeUnexpectedException());
  }

  function handleApplyPreset(preset: PresetCase) {
    setActiveSection('sandbox');
    setActiveTab(preset.tab);
    if (preset.tab === 'get-id') {
      setIdInput(preset.value);
    } else if (preset.tab === 'search') {
      setSearchInput(preset.value);
    } else if (preset.tab === 'create') {
      setCreateJsonInput(preset.value);
    }
    handleRunRequest(preset.tab, preset.value);
  }

  function handleResetCatalog() {
    setCatalog(INITIAL_PRODUCTS);
    setIdInput('1');
    setSearchInput('Mechanical');
    const fresh = executeGetProduct('1', INITIAL_PRODUCTS);
    setLastResult(fresh);
    setLogEntries([fresh.logEntry]);
  }

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // Clipboard API unavailable in restricted frame; fail silently
    }
  }

  const formattedJsonResponse = JSON.stringify(lastResult.responseBody, null, 2);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveSection('sandbox')}
            className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            Catalog Error Guard
          </button>

          <nav aria-label="Workspace Sections" className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveSection('sandbox')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'sandbox'
                  ? 'text-blue-700 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              API Sandbox
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('source')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'source'
                  ? 'text-blue-700 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Source Explorer
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('matrix')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSection === 'matrix'
                  ? 'text-blue-700 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Test Matrix
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleResetCatalog}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Catalog</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile section switcher */}
      <div className="border-b border-slate-200 bg-white px-4 py-2 md:hidden">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['sandbox', 'source', 'matrix'] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setActiveSection(sec)}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                activeSection === sec ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {sec === 'sandbox' ? 'API Sandbox' : sec === 'source' ? 'Source Code' : 'Test Matrix'}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Summary Intro */}
        <section className="mb-8 border-b border-slate-200 pb-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span>Spring Boot 3.4.2</span>
                <span aria-hidden="true">·</span>
                <span>Java 21</span>
                <span aria-hidden="true">·</span>
                <span>Maven</span>
                <span aria-hidden="true">·</span>
                <span>SLF4J + Logback</span>
                <span aria-hidden="true">·</span>
                <span>JUnit 5 + MockMvc</span>
              </div>
              <h1 className="max-w-3xl text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                Centralized @RestControllerAdvice Error Handling &amp; Input Guardrails
              </h1>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-600">
              <span className="select-all rounded-md border border-slate-200 bg-white px-3 py-2">
                mvn test
              </span>
              <button
                type="button"
                onClick={() => copyText('mvn-test', 'mvn test')}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 font-sans text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedId === 'mvn-test' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Command</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 1: INTERACTIVE SANDBOX */}
        {activeSection === 'sandbox' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Column: Request Builder & Presets */}
              <div className="space-y-6 lg:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Request Builder</h2>
                    <span className="font-mono text-xs text-slate-500">/api/products</span>
                  </div>

                  {/* Endpoint Segmented Tabs */}
                  <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:grid-cols-4">
                    {[
                      { id: 'get-id', label: 'GET /{id}' },
                      { id: 'search', label: 'Search' },
                      { id: 'create', label: 'POST' },
                      { id: 'fault-500', label: 'Fault 500' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as EndpointTab)}
                        className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          activeTab === tab.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {activeTab === 'get-id' && (
                    <div className="space-y-3">
                      <label htmlFor="product-id-input" className="block text-xs font-medium text-slate-700">
                        Path variable: <code className="font-mono text-slate-900">id</code> (positive integer, max 19 digits)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="product-id-input"
                          type="text"
                          value={idInput}
                          onChange={(e) => setIdInput(e.target.value)}
                          placeholder="e.g. 1, 999, abc, -5"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRunRequest('get-id')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Send</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'search' && (
                    <div className="space-y-3">
                      <label htmlFor="search-q-input" className="block text-xs font-medium text-slate-700">
                        Query param: <code className="font-mono text-slate-900">q</code> (non-blank, &le; 80 chars, no CR/LF or &lt; &gt;)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="search-q-input"
                          type="text"
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                          placeholder="Search name, SKU, or category"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRunRequest('search')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Send</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'create' && (
                    <div className="space-y-3">
                      <label htmlFor="create-json-input" className="block text-xs font-medium text-slate-700">
                        JSON request body (<code className="font-mono text-slate-900">CreateProductRequest</code>)
                      </label>
                      <textarea
                        id="create-json-input"
                        rows={7}
                        value={createJsonInput}
                        onChange={(e) => setCreateJsonInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRunRequest('create')}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Send POST /api/products</span>
                      </button>
                    </div>
                  )}

                  {activeTab === 'fault-500' && (
                    <div className="space-y-4">
                      <p className="text-sm leading-relaxed text-slate-600">
                        Simulates an unhandled <code className="font-mono text-xs text-slate-900">RuntimeException</code> thrown inside <code className="font-mono text-xs text-slate-900">ProductService</code>.
                        Verify that <code className="font-mono text-xs text-slate-900">GlobalExceptionHandler</code> logs the full stack trace to Logback at <code className="font-mono text-xs text-slate-900">ERROR</code> level while returning a safe generic <code className="font-mono text-xs text-slate-900">500</code> payload.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleRunRequest('fault-500')}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-800 transition-colors cursor-pointer"
                      >
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                        <span>Trigger Unexpected RuntimeException</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Preset Test Cases */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 text-base font-semibold text-slate-900">Quick Verification Cases</h2>
                  <p className="mb-4 text-xs text-slate-500">
                    Click any scenario from the JUnit 5 suite to inspect its HTTP response and server Logback line.
                  </p>
                  <div className="divide-y divide-slate-100">
                    {PRESET_CASES.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleApplyPreset(preset)}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-xs transition-colors hover:bg-slate-50 px-2 -mx-2 rounded-md cursor-pointer"
                      >
                        <span className="font-medium text-slate-800">{preset.label}</span>
                        <span className="font-mono text-slate-500 whitespace-nowrap shrink-0">
                          {preset.expectedStatus}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Client JSON Response + Server Logback Output */}
              <div className="space-y-6 lg:col-span-7">
                {/* HTTP Response Viewer */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <h2 className="text-base font-semibold text-slate-900">HTTP Client Response</h2>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={`font-mono text-xs font-semibold ${statusTone(lastResult.httpStatus)}`}>
                        {lastResult.statusText}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('json-response', formattedJsonResponse)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      {copiedId === 'json-response' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                    {formattedJsonResponse}
                  </pre>

                  <p className="mt-3 text-xs text-slate-500">
                    Notice: stack traces, internal class names, and raw exception strings are never serialized into client JSON responses.
                  </p>
                </div>

                {/* SLF4J + Logback Server Console */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-slate-600" aria-hidden="true" />
                      <h2 className="text-base font-semibold text-slate-900">SLF4J + Logback Server Log</h2>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-slate-500">logback-spring.xml</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLogEntries([])}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                    {logEntries.length === 0 ? (
                      <div className="py-6 text-center text-slate-500">
                        Log stream cleared. Send a request to view formatted Logback output.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {logEntries.map((entry) => (
                          <div key={entry.id} className="border-b border-slate-800/80 pb-2 last:border-none last:pb-0">
                            <div className="break-all">
                              <span className="text-slate-400">{entry.timestamp}</span>{' '}
                              <span className="text-slate-500">[{entry.thread}]</span>{' '}
                              <span className={`font-semibold ${logLevelTone(entry.level)}`}>
                                {entry.level.padEnd(5, ' ')}
                              </span>{' '}
                              <span className="text-sky-300">{entry.logger}</span>{' '}
                              <span className="text-slate-400">-</span>{' '}
                              <span className="text-slate-100">{entry.message}</span>
                            </div>
                            {entry.stackTrace && (
                              <pre className="mt-1.5 whitespace-pre-wrap pl-4 text-[11px] text-red-300/90">
                                {entry.stackTrace}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Live In-Memory Catalog Table */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">In-Memory Product Store</h2>
                    <span className="font-mono text-xs text-slate-500">{catalog.length} items</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                          <th className="py-2 pr-4">ID</th>
                          <th className="py-2 pr-4">SKU</th>
                          <th className="py-2 pr-4">Product Name</th>
                          <th className="py-2 pr-4">Category</th>
                          <th className="py-2 text-right">Price (USD)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {catalog.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{item.id}</td>
                            <td className="py-2.5 pr-4 font-mono text-xs font-medium text-slate-900">{item.sku}</td>
                            <td className="py-2.5 pr-4 text-slate-800">{item.name}</td>
                            <td className="py-2.5 pr-4 text-slate-600">{item.category}</td>
                            <td className="py-2.5 text-right font-mono text-xs font-medium text-slate-900">
                              ${item.price.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2: SOURCE EXPLORER */}
        {activeSection === 'source' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* File Tree */}
            <aside className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
              <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                <FolderTree className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">Maven Project Files</h2>
              </div>

              <div className="space-y-5">
                {FILE_GROUPS.map((group) => {
                  const files = PROJECT_FILES.filter((f) => f.group === group);
                  return (
                    <div key={group}>
                      <h3 className="mb-1.5 px-2 text-xs font-semibold text-slate-500">{group}</h3>
                      <div className="space-y-0.5">
                        {files.map((file) => (
                          <button
                            key={file.path}
                            type="button"
                            onClick={() => setSelectedFilePath(file.path)}
                            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                              selectedFile.path === file.path
                                ? 'bg-blue-50 font-semibold text-blue-800'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate font-mono">{file.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Code Viewer */}
            <section className="rounded-xl border border-slate-200 bg-white lg:col-span-8 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-semibold text-slate-900">
                    {selectedFile.path}
                  </div>
                  <div className="text-xs text-slate-500">
                    {selectedFile.content.split('\n').length} lines · {selectedFile.language}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(selectedFile.path, selectedFile.content)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === selectedFile.path ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy File</span>
                    </>
                  )}
                </button>
              </div>

              <div className="max-h-[720px] overflow-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                <table className="w-full border-collapse">
                  <tbody>
                    {selectedFile.content.split('\n').map((line, index) => (
                      <tr key={index} className="hover:bg-slate-900/70">
                        <td className="w-10 select-none pr-4 text-right text-slate-600 align-top">
                          {index + 1}
                        </td>
                        <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* SECTION 3: TEST & VALIDATION MATRIX */}
        {activeSection === 'matrix' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Validation Rules &amp; JUnit 5 MockMvc Coverage Matrix
                  </h2>
                  <p className="text-sm text-slate-600">
                    Every boundary guardrail and exception path verified in <code className="font-mono text-xs text-slate-900">ProductControllerTest.java</code> and <code className="font-mono text-xs text-slate-900">InputValidatorTest.java</code>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFilePath('src/test/java/com/example/catalog/controller/ProductControllerTest.java');
                    setActiveSection('source');
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Test File
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 pr-4">Scenario / Guardrail</th>
                      <th className="py-3 pr-4">Handler / Validator</th>
                      <th className="py-3 pr-4">HTTP Status</th>
                      <th className="py-3 pr-4">Error Code</th>
                      <th className="py-3 pr-4">Log Level</th>
                      <th className="py-3">JUnit 5 Test Case</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {TEST_MATRIX.map((row) => (
                      <tr key={row.testMethod} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-medium text-slate-900">{row.rule}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-600">{row.validator}</td>
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {row.httpStatus}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-700">{row.errorCode}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-700">{row.logLevel}</td>
                        <td className="py-3 font-mono text-xs text-blue-700">{row.testMethod}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
