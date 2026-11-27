export namespace app {
	
	export class CustomerDTO {
	    name: string;
	    orderCount: number;
	    receivable: number;
	
	    static createFrom(source: any = {}) {
	        return new CustomerDTO(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.orderCount = source["orderCount"];
	        this.receivable = source["receivable"];
	    }
	}
	export class EventDTO {
	    id: number;
	    orderCode: string;
	    eventType: string;
	    fromStatus: string;
	    toStatus: string;
	    at: string;
	    payload: string;
	
	    static createFrom(source: any = {}) {
	        return new EventDTO(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.orderCode = source["orderCode"];
	        this.eventType = source["eventType"];
	        this.fromStatus = source["fromStatus"];
	        this.toStatus = source["toStatus"];
	        this.at = source["at"];
	        this.payload = source["payload"];
	    }
	}
	export class EventPage {
	    rows: EventDTO[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new EventPage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.rows = this.convertValues(source["rows"], EventDTO);
	        this.total = source["total"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ItemDTO {
	    model: string;
	    size: string;
	    playerName: string;
	    playerNumber: string;
	    material: string;
	    printType: string;
	    qty: number;
	    unitPrice: number;
	    notes: string;
	    sleeve: string;
	    collar: string;
	    buttons: string;
	    bonusQty: number;
	
	    static createFrom(source: any = {}) {
	        return new ItemDTO(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.model = source["model"];
	        this.size = source["size"];
	        this.playerName = source["playerName"];
	        this.playerNumber = source["playerNumber"];
	        this.material = source["material"];
	        this.printType = source["printType"];
	        this.qty = source["qty"];
	        this.unitPrice = source["unitPrice"];
	        this.notes = source["notes"];
	        this.sleeve = source["sleeve"];
	        this.collar = source["collar"];
	        this.buttons = source["buttons"];
	        this.bonusQty = source["bonusQty"];
	    }
	}
	export class KPI {
	    orderCount: number;
	    revenue: number;
	    cashIn: number;
	    receivable: number;
	
	    static createFrom(source: any = {}) {
	        return new KPI(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.orderCount = source["orderCount"];
	        this.revenue = source["revenue"];
	        this.cashIn = source["cashIn"];
	        this.receivable = source["receivable"];
	    }
	}
	export class OrderInput {
	    customer: string;
	    orderDate: string;
	    dueDate: string;
	    shippingAddress: string;
	    notes: string;
	    items: ItemDTO[];
	    downPayment: number;
	
	    static createFrom(source: any = {}) {
	        return new OrderInput(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.customer = source["customer"];
	        this.orderDate = source["orderDate"];
	        this.dueDate = source["dueDate"];
	        this.shippingAddress = source["shippingAddress"];
	        this.notes = source["notes"];
	        this.items = this.convertValues(source["items"], ItemDTO);
	        this.downPayment = source["downPayment"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class PaymentInput {
	    amount: number;
	    method: string;
	    paidAt: string;
	    note: string;
	
	    static createFrom(source: any = {}) {
	        return new PaymentInput(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.amount = source["amount"];
	        this.method = source["method"];
	        this.paidAt = source["paidAt"];
	        this.note = source["note"];
	    }
	}

}

export namespace service {
	
	export class ItemRow {
	    model: string;
	    size: string;
	    playerName: string;
	    playerNumber: string;
	    material: string;
	    printType: string;
	    qty: number;
	    unitPrice: number;
	    lineTotal: number;
	    sleeve: string;
	    collar: string;
	    buttons: string;
	    bonusQty: number;
	    notes: string;
	
	    static createFrom(source: any = {}) {
	        return new ItemRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.model = source["model"];
	        this.size = source["size"];
	        this.playerName = source["playerName"];
	        this.playerNumber = source["playerNumber"];
	        this.material = source["material"];
	        this.printType = source["printType"];
	        this.qty = source["qty"];
	        this.unitPrice = source["unitPrice"];
	        this.lineTotal = source["lineTotal"];
	        this.sleeve = source["sleeve"];
	        this.collar = source["collar"];
	        this.buttons = source["buttons"];
	        this.bonusQty = source["bonusQty"];
	        this.notes = source["notes"];
	    }
	}
	export class PaymentRow {
	    id: number;
	    amount: number;
	    method: string;
	    paidAt: string;
	    note: string;
	    voidedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new PaymentRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.amount = source["amount"];
	        this.method = source["method"];
	        this.paidAt = source["paidAt"];
	        this.note = source["note"];
	        this.voidedAt = source["voidedAt"];
	    }
	}
	export class OrderDetail {
	    code: string;
	    customer: string;
	    orderDate: string;
	    dueDate: string;
	    status: string;
	    payStatus: string;
	    total: number;
	    paid: number;
	    shippingAddress: string;
	    notes: string;
	    items: ItemRow[];
	    payments: PaymentRow[];
	
	    static createFrom(source: any = {}) {
	        return new OrderDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.customer = source["customer"];
	        this.orderDate = source["orderDate"];
	        this.dueDate = source["dueDate"];
	        this.status = source["status"];
	        this.payStatus = source["payStatus"];
	        this.total = source["total"];
	        this.paid = source["paid"];
	        this.shippingAddress = source["shippingAddress"];
	        this.notes = source["notes"];
	        this.items = this.convertValues(source["items"], ItemRow);
	        this.payments = this.convertValues(source["payments"], PaymentRow);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class OrderFilter {
	    query: string;
	    status: string;
	    page: number;
	
	    static createFrom(source: any = {}) {
	        return new OrderFilter(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.query = source["query"];
	        this.status = source["status"];
	        this.page = source["page"];
	    }
	}
	export class OrderRow {
	    code: string;
	    customer: string;
	    orderDate: string;
	    dueDate: string;
	    status: string;
	    payStatus: string;
	    total: number;
	    paid: number;
	
	    static createFrom(source: any = {}) {
	        return new OrderRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.customer = source["customer"];
	        this.orderDate = source["orderDate"];
	        this.dueDate = source["dueDate"];
	        this.status = source["status"];
	        this.payStatus = source["payStatus"];
	        this.total = source["total"];
	        this.paid = source["paid"];
	    }
	}
	export class OrderPage {
	    rows: OrderRow[];
	    total: number;
	
	    static createFrom(source: any = {}) {
	        return new OrderPage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.rows = this.convertValues(source["rows"], OrderRow);
	        this.total = source["total"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class TrashRow {
	    code: string;
	    customer: string;
	    total: number;
	    deletedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new TrashRow(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.customer = source["customer"];
	        this.total = source["total"];
	        this.deletedAt = source["deletedAt"];
	    }
	}

}

