export const sources = [
  { id: "salesforce", name: "Salesforce metadata", short: "Salesforce", type: "salesforce", mark: "S", status: "Sample catalog", items: 4, description: "Illustrative Salesforce metadata and Apex implementation details." },
  { id: "azure", name: "Azure DevOps", short: "Azure DevOps", type: "azure", mark: "A", status: "Sample catalog", items: 3, description: "Illustrative repository files, work items, and pipeline configuration." },
  { id: "portal", name: "Customer portal", short: "Portal", type: "portal", mark: "P", status: "Sample catalog", items: 1, description: "Illustrative portal components and client-side data flows." }
];

export const components = [
  {
    id: "storefront", name: "Commerce Storefront", kind: "Experience Cloud", source: "portal", icon: "P",
    description: "Customer-facing storefront for browsing the catalog and submitting orders.",
    responsibility: "Renders product search and checkout journeys, then hands order submission to the platform API.",
    owner: "Digital Experience", status: "Documented", confidence: 0.91,
    evidence: [
      { id: "ev-storefront", label: "Storefront checkout", path: "sample-portal/src/checkout/CheckoutPage.js", lines: "L42-L78", excerpt: "submitOrder(cart, deliveryAddress) calls POST /commerce/orders before navigating to the order confirmation route.", source: "portal" },
      { id: "ev-storefront-api", label: "Order API client", path: "sample-portal/src/api/commerceClient.js", lines: "L18-L35", excerpt: "The browser client sends an order payload to the configured commerce service.", source: "portal" }
    ]
  },
  {
    id: "experience", name: "Experience Cloud", kind: "Salesforce platform", source: "salesforce", icon: "S",
    description: "Authenticated customer experience and portal runtime hosted on Salesforce.",
    responsibility: "Hosts customer-facing Lightning pages and provides the authenticated Salesforce user context.",
    owner: "Salesforce Platform", status: "Documented", confidence: 0.88,
    evidence: [
      { id: "ev-experience", label: "Experience site configuration", path: "force-app/main/default/networks/Customer_Experience.network-meta.xml", lines: "L1-L24", excerpt: "The Customer Experience network is configured as the customer-facing site.", source: "salesforce" },
      { id: "ev-exp-store", label: "Site route", path: "sample-portal/src/routes.js", lines: "L12-L28", excerpt: "The storefront route is mounted beneath the customer experience application.", source: "portal" }
    ]
  },
  {
    id: "order-api", name: "Order API", kind: "Apex REST", source: "salesforce", icon: "API",
    description: "Validates and creates commerce orders for customer checkout.",
    responsibility: "Validates order payloads, applies order submission rules, and delegates persistence to the order service.",
    owner: "Commerce Services", status: "Documented", confidence: 0.95,
    evidence: [
      { id: "ev-order-rest", label: "Apex REST endpoint", path: "force-app/main/default/classes/OrderRestResource.cls", lines: "L1-L54", excerpt: "@RestResource(urlMapping='/commerce/orders/*') exposes the order submission endpoint.", source: "salesforce" },
      { id: "ev-order-service", label: "Order service", path: "force-app/main/default/classes/OrderService.cls", lines: "L20-L61", excerpt: "submitOrder validates line items and creates the order and order lines.", source: "salesforce" }
    ]
  },
  {
    id: "order-service", name: "Order Service", kind: "Apex service", source: "salesforce", icon: "S",
    description: "Application service that enforces order validation and coordinates persistence.",
    responsibility: "Checks order eligibility and item quantities before writing order records.",
    owner: "Commerce Services", status: "Documented", confidence: 0.92,
    evidence: [
      { id: "ev-service", label: "Order service implementation", path: "force-app/main/default/classes/OrderService.cls", lines: "L20-L61", excerpt: "submitOrder checks requested quantities and persists Order__c and Order_Line__c records.", source: "salesforce" },
      { id: "ev-service-test", label: "Order service tests", path: "force-app/main/default/classes/OrderServiceTest.cls", lines: "L30-L89", excerpt: "Tests cover valid submission and rejection of an unavailable item.", source: "salesforce" }
    ]
  },
  {
    id: "order-object", name: "Order__c", kind: "Custom object", source: "salesforce", icon: "S",
    description: "Salesforce record representing a submitted commerce order.",
    responsibility: "Stores order status, customer reference, and submission details.",
    owner: "Commerce Services", status: "Documented", confidence: 0.9,
    evidence: [
      { id: "ev-order-object", label: "Order object metadata", path: "force-app/main/default/objects/Order__c/Order__c.object-meta.xml", lines: "L1-L29", excerpt: "Order__c is a custom object used to track commerce orders.", source: "salesforce" },
      { id: "ev-order-field", label: "Order status field", path: "force-app/main/default/objects/Order__c/fields/Status__c.field-meta.xml", lines: "L1-L20", excerpt: "Status__c records the order processing state.", source: "salesforce" }
    ]
  },
  {
    id: "inventory", name: "Inventory Service", kind: "Azure Function", source: "azure", icon: "A",
    description: "Read-only inventory lookup used to confirm item availability.",
    responsibility: "Returns available-to-sell quantities for requested product SKUs.",
    owner: "Integration Platform", status: "Documented", confidence: 0.84,
    evidence: [
      { id: "ev-inventory", label: "Inventory function", path: "src/Inventory.Functions/CheckAvailability.cs", lines: "L24-L67", excerpt: "The function maps requested SKUs to the inventory provider and returns availability.", source: "azure" },
      { id: "ev-inventory-api", label: "Inventory API contract", path: "api/inventory-openapi.yaml", lines: "L16-L48", excerpt: "GET /inventory/{sku} returns an available quantity and a last-updated timestamp.", source: "azure" }
    ]
  },
  {
    id: "erp", name: "ERP Gateway", kind: "Azure integration", source: "azure", icon: "A",
    description: "Integration boundary for downstream enterprise resource planning services.",
    responsibility: "Receives order events and translates the platform order format for the ERP system.",
    owner: "Integration Platform", status: "Documented", confidence: 0.82,
    evidence: [
      { id: "ev-erp", label: "Order event handler", path: "src/Erp.Gateway/OrderCreatedHandler.cs", lines: "L15-L52", excerpt: "OrderCreated events are mapped to the ERP order contract and sent to the gateway.", source: "azure" },
      { id: "ev-erp-pipeline", label: "Gateway deployment", path: "azure-pipelines.yml", lines: "L36-L72", excerpt: "The integration gateway is built and deployed by the integration pipeline.", source: "azure" }
    ]
  },
  {
    id: "erp-system", name: "ERP System", kind: "External service", source: "azure", icon: "E",
    description: "External system of record for order fulfillment and financial processing.",
    responsibility: "Accepts submitted order records for fulfillment and downstream financial processes.",
    owner: "Enterprise Applications", status: "External", confidence: 0.71,
    evidence: [
      { id: "ev-erp-contract", label: "ERP order contract", path: "contracts/erp/order-v2.schema.json", lines: "L1-L38", excerpt: "The ERP gateway publishes the version 2 order payload contract.", source: "azure" },
      { id: "ev-erp-config", label: "Gateway routing configuration", path: "src/Erp.Gateway/appsettings.sample.json", lines: "L4-L14", excerpt: "The order route targets the configured ERP integration endpoint.", source: "azure" }
    ]
  }
];

export const dependencies = [
  { from: "storefront", to: "experience", label: "hosted in", evidence: ["ev-experience", "ev-exp-store"], kind: "hosting" },
  { from: "storefront", to: "order-api", label: "submits order", evidence: ["ev-storefront", "ev-order-rest"], kind: "api" },
  { from: "experience", to: "order-api", label: "routes checkout to", evidence: ["ev-exp-store", "ev-order-rest"], kind: "api" },
  { from: "order-api", to: "order-service", label: "delegates to", evidence: ["ev-order-rest", "ev-order-service"], kind: "code" },
  { from: "order-service", to: "order-object", label: "persists", evidence: ["ev-service", "ev-order-object"], kind: "data" },
  { from: "order-service", to: "inventory", label: "checks availability", evidence: ["ev-service", "ev-inventory"], kind: "integration" },
  { from: "order-service", to: "erp", label: "publishes order event", evidence: ["ev-service", "ev-erp"], kind: "integration" },
  { from: "erp", to: "erp-system", label: "translates to", evidence: ["ev-erp", "ev-erp-contract"], kind: "integration" }
];

export const integrations = [
  { id: "commerce-orders", name: "Commerce Orders API", method: "POST", endpoint: "/commerce/orders", owner: "Salesforce Commerce", target: "Order API", description: "Creates an order after validating the customer checkout payload.", request: "{ cartId, items[], deliveryAddress }", response: "{ orderId, status, submittedAt }", evidence: ["ev-storefront", "ev-order-rest"], status: "Illustrative contract" },
  { id: "inventory-lookup", name: "Inventory Availability API", method: "GET", endpoint: "/inventory/{sku}", owner: "Integration Platform", target: "Inventory Service", description: "Reads availability for a product SKU during order validation.", request: "Path: sku", response: "{ sku, availableQuantity, updatedAt }", evidence: ["ev-inventory", "ev-inventory-api"], status: "Illustrative contract" },
  { id: "erp-order-event", name: "ERP Order Event", method: "EVENT", endpoint: "OrderCreated v2", owner: "Salesforce Commerce", target: "ERP Gateway", description: "Notifies the gateway that an accepted order is ready for downstream processing.", request: "{ orderId, customerId, lines[], submittedAt }", response: "Acknowledgement / retry on failure", evidence: ["ev-service", "ev-erp", "ev-erp-contract"], status: "Illustrative contract" }
];

export const recentKnowledge = [
  { component: "Order API", detail: "Apex REST · 2 source references", initials: "JD", time: "12 min ago" },
  { component: "ERP Gateway", detail: "Azure DevOps · 2 source references", initials: "ML", time: "1 hour ago" },
  { component: "Commerce Storefront", detail: "Portal · 2 source references", initials: "AK", time: "Yesterday" }
];

export const presentationSlides = [
  { kicker: "PLATFORM OVERVIEW · 01", title: "Salesforce Commerce Platform", description: "A customer storefront connects through Salesforce order services to inventory and ERP systems. This walkthrough uses sample architecture data; each relationship links to evidence.", component: "storefront" },
  { kicker: "CUSTOMER JOURNEY · 02", title: "From storefront to order", description: "The storefront runs in the customer experience and submits checkout to the Commerce Orders API. The cited portal client and Apex REST resource illustrate both sides of this handoff.", component: "order-api" },
  { kicker: "BUSINESS RULES · 03", title: "Validate before persistence", description: "The order service checks item availability, applies submission rules, and persists the order records. Use its class and test evidence to understand the documented responsibility.", component: "order-service" },
  { kicker: "CONNECTED SYSTEMS · 04", title: "Inventory and ERP integrations", description: "Inventory is queried for product availability. Accepted order events flow to the ERP gateway, where they are mapped to a downstream contract.", component: "inventory" },
  { kicker: "CHANGE CONFIDENCE · 05", title: "Trace impact with evidence", description: "Before changing a component, inspect every evidence-backed downstream dependency. The impact view shows the path and citations that support each conclusion.", component: "erp" }
];

export function getComponent(id) {
  return components.find((component) => component.id === id);
}

export function getEvidence(id) {
  return components.flatMap((component) => component.evidence).find((evidence) => evidence.id === id);
}
