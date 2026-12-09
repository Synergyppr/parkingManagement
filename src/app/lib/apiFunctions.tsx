// Tenants
const LoginEndpoint = process.env.LOGIN_ENDPOINT + "";
const GetTenantsEndpoint = process.env.GET_TENANTS_ENDPOINT + "";
const CreateAndUpdateTenantEndpoint =
  process.env.CREATE_AND_UPDATE_TENANT_ENDPOINT + "";
const DeleteTenantEndpoint = process.env.DELETE_TENANT_ENDPOINT + "";
// Users
const GetUsersByTenantEndpoint = process.env.GET_USERS_BY_TENANT_ENDPOINT + "";
const GetAllAppUsersByPropertyEndpoint =
  process.env.GET_ALL_APP_USERS_BY_PROPERTY_ENDPOINT + "";
const GetAppUserByIdEndpoint = process.env.GET_APP_USER_BY_ID_ENDPOINT + "";
const CreateAndUpdateAppUserByEndpoint =
  process.env.CREATE_AND_UPDATE_APP_USER_BY_ENDPOINT + "";
const DeleteAppUserByEndpoint = process.env.DELETE_APP_USER_BY_ENDPOINT + "";
// Properties
const GetPropertiesByTenantEndpoint =
  process.env.GET_PROPERTIES_BY_TENANT_ENDPOINT + "";
const GetPropertyByEndpoint = process.env.GET_PROPERTY_BY_ENDPOINT + "";
const CreateAndUpdatePropertyEndpoint =
  process.env.CREATE_AND_UPDATE_PROPERTY_ENDPOINT + "";
const DeletePropertyEndpoint = process.env.DELETE_PROPERTY_ENDPOINT + "";
// Valet Tickets
const GetValetTicketByEndpoint = process.env.GET_VALET_TICKET_BY_ENDPOINT + ""; // api/getTicket
const GetTicketDetailsByTicketIdEndpoint =
  process.env.GET_TICKET_DETAILS_BY_TICKET_ID_ENDPOINT + "";
const GetTicketReportEndpoint =
  process.env.GET_VALET_TICKET_REPORT_ENDPOINT + "";
const GetVehicleByPatronTicketIdEndpoint =
  process.env.GET_VEHICLE_BY_PATRON_TICKET_ID_ENDPOINT + ""; // api/getVehicle/byTicketId
const GetVehicleByPatronPhoneEndpoint =
  process.env.GET_VEHICLE_BY_PATRON_PHONE_ENDPOINT + ""; // api/getVehicle/byPhone
const CreateValetTicketEndpoint = process.env.CREATE_VALET_TICKET_ENDPOINT + ""; // api/vehicleCheckIn
const UpdateValetTicketStatusEndpoint =
  process.env.UPDATE_VALET_TICKET_STATUS_ENDPOINT + ""; // api/vehicleStatus
const CreatePatronRatingEndpoint =
  process.env.CREATE_PATRON_RATING_ENDPOINT + ""; // api/patronRating
const ReadNotificationEndpoint = process.env.READ_NOTIFICATION_ENDPOINT + "";
const UnreadNotificationEndpoint =
  process.env.UNREAD_NOTIFICATION_ENDPOINT + "";
const NotificationHubEndpoint = process.env.NOTIFICATION_HUB_ENDPOINT + "";
const ValetTransactionEndpoint = process.env.VALET_TRANSACTION_ENDPOINT + "";
const GetTransactionTypesEndpoint =
  process.env.GET_TRANSACTION_TYPES_ENDPOINT + "";
const CreateOrUpdateTransactionTypesEndpoint =
  process.env.CREATE_OR_UPDATE_TRANSACTION_TYPES_ENDPOINT + "";
const DeleteTransactionTypesEndpoint =
  process.env.DELETE_TRANSACTION_TYPES_ENDPOINT + "";
const GetVehicleDropdownDataEndpoint =
  process.env.GET_VEHICLE_DROPDOWN_DATA_ENDPOINT + "";
const CreateOrUpdateBrandsAndModelsEndpoint =
  process.env.CREATE_OR_UPDATE_BRANDS_AND_MODELS_ENDPOINT + "";
const DeleteBrandsAndModelsEndpoint =
  process.env.DELETE_BRANDS_WITH_MODELS_ENDPOINT + "";
const DeleteModelsEndpoint = process.env.DELETE_CAR_MODELS_ENDPOINT + "";
const CreateOrUpdateVehicleTypesEndpoint =
  process.env.CREATE_OR_UPDATE_VEHICLE_TYPES_ENDPOINT + "";
const DeleteVehicleTypesEndpoint =
  process.env.DELETE_VEHICLE_TYPES_ENDPOINT + "";
const CreateOrUpdateVehicleColorsEndpoint =
  process.env.CREATE_OR_UPDATE_VEHICLE_COLORS_ENDPOINT + "";
const DeleteVehicleColorsEndpoint =
  process.env.DELETE_VEHICLE_COLORS_ENDPOINT + "";
const BulkVehiclesEndpoint = process.env.BULK_VEHICLES_ENDPOINT + "";
const GetPropertyDevicesEndpoint =
  process.env.GET_PROPERTY_DEVICES_ENDPOINT + "";
const CreateOrUpdateDeviceEndpoint =
  process.env.CREATE_OR_UPDATE_DEVICE_ENDPOINT + "";
const DeleteDeviceEndpoint = process.env.DELETE_DEVICE_ENDPOINT + "";
const GetTipsReportEndpoint =
  process.env.GET_VALET_TIPS_REPORT_ENDPOINT + "";
const GetSurveyReportEndpoint = process.env.GET_SURVEY_REPORT_ENDPOINT + "";
const GetPatronRatingByIdEndpoint =
  process.env.GET_PATRON_RATING_BY_ID_ENDPOINT + "";
// Evertec Payment Terminals
const EvertecTerminalGetAllEndpoint =
  process.env.EVERTEC_TERMINAL_GET_ALL_ENDPOINT + "";
const EvertecTerminalCreateEndpoint =
  process.env.EVERTEC_TERMINAL_CREATE_ENDPOINT + "";
const EvertecTerminalUpdateEndpoint =
  process.env.EVERTEC_TERMINAL_UPDATE_ENDPOINT + "";
const EvertecTerminalDeleteEndpoint =
  process.env.EVERTEC_TERMINAL_DELETE_ENDPOINT + "";
// KeyHub & KeySlot
const KeyHubGetByPropertyEndpoint =
  process.env.KEYHUB_GET_BY_PROPERTY_ENDPOINT + "";
const KeyHubGetByIdEndpoint = process.env.KEYHUB_GET_BY_ID_ENDPOINT + "";
const KeyHubCreateEndpoint = process.env.KEYHUB_CREATE_ENDPOINT + "";
const KeyHubUpdateEndpoint = process.env.KEYHUB_UPDATE_ENDPOINT + "";
const KeyHubDeleteEndpoint = process.env.KEYHUB_DELETE_ENDPOINT + "";
const KeySlotGetByKeyHubEndpoint =
  process.env.KEYSLOT_GET_BY_KEYHUB_ENDPOINT + "";
const KeySlotGetByIdEndpoint = process.env.KEYSLOT_GET_BY_ID_ENDPOINT + "";
const KeySlotCreateEndpoint = process.env.KEYSLOT_CREATE_ENDPOINT + "";
const KeySlotUpdateEndpoint = process.env.KEYSLOT_UPDATE_ENDPOINT + "";
const KeySlotDeleteEndpoint = process.env.KEYSLOT_DELETE_ENDPOINT + "";
// Property Configuration & Parking Floors (multi-level parking)
const PropertyConfigurationGetEndpoint =
  process.env.PROPERTY_CONFIGURATION_GET_ENDPOINT + "";
const PropertyConfigurationUpdateEndpoint =
  process.env.PROPERTY_CONFIGURATION_UPDATE_ENDPOINT + "";
const PropertyFloorsGetByPropertyEndpoint =
  process.env.PROPERTY_FLOORS_GET_BY_PROPERTY_ENDPOINT + "";
const PropertyFloorsGetByIdEndpoint =
  process.env.PROPERTY_FLOORS_GET_BY_ID_ENDPOINT + "";
const PropertyFloorsCreateEndpoint =
  process.env.PROPERTY_FLOORS_CREATE_ENDPOINT + "";
const PropertyFloorsUpdateEndpoint =
  process.env.PROPERTY_FLOORS_UPDATE_ENDPOINT + "";
const PropertyFloorsDeleteEndpoint =
  process.env.PROPERTY_FLOORS_DELETE_ENDPOINT + "";

// Registry names for the endpoints above (shared by API routes — no magic strings)
export const PARKING_FLOOR_ENDPOINTS = {
  CONFIGURATION_GET: "Property Configuration Get",
  CONFIGURATION_UPDATE: "Property Configuration Update",
  FLOORS_GET_BY_PROPERTY: "Property Floors Get By Property",
  FLOORS_GET_BY_ID: "Property Floors Get By Id",
  FLOORS_CREATE: "Property Floors Create",
  FLOORS_UPDATE: "Property Floors Update",
  FLOORS_DELETE: "Property Floors Delete",
} as const;
// Evertec Void, Refund & Journal
const EvertecVoidEndpoint = process.env.EVERTEC_VOID_ENDPOINT + "";
const EvertecRefundEndpoint = process.env.EVERTEC_REFUND_ENDPOINT + "";
const EvertecAthMovilRefundEndpoint =
  process.env.EVERTEC_ATH_MOVIL_REFUND_ENDPOINT + "";
const EvertecJournalEndpoint = process.env.EVERTEC_JOURNAL_ENDPOINT + "";

const Endpoints = [
  {
    name: "Login",
    endpoint: LoginEndpoint,
  },
  {
    name: "Get Tenants",
    endpoint: GetTenantsEndpoint,
  },
  {
    name: "Create And Update Tenant",
    endpoint: CreateAndUpdateTenantEndpoint,
  },
  {
    name: "Delete Tenant",
    endpoint: DeleteTenantEndpoint,
  },
  {
    name: "Get Users By Tenant",
    endpoint: GetUsersByTenantEndpoint,
  },
  {
    name: "Get All App Users By Property",
    endpoint: GetAllAppUsersByPropertyEndpoint,
  },
  {
    name: "Get App User By ID",
    endpoint: GetAppUserByIdEndpoint,
  },
  {
    name: "Create And Update App User",
    endpoint: CreateAndUpdateAppUserByEndpoint,
  },
  {
    name: "Delete App User",
    endpoint: DeleteAppUserByEndpoint,
  },
  {
    name: "Get Properties By Tenant",
    endpoint: GetPropertiesByTenantEndpoint,
  },
  {
    name: "Get Property By",
    endpoint: GetPropertyByEndpoint,
  },
  {
    name: "Create And Update Property",
    endpoint: CreateAndUpdatePropertyEndpoint,
  },
  {
    name: "Delete Property",
    endpoint: DeletePropertyEndpoint,
  },
  {
    name: "Get Valet Ticket By",
    endpoint: GetValetTicketByEndpoint,
  },
  {
    name: "Get Ticket Details By Ticket ID",
    endpoint: GetTicketDetailsByTicketIdEndpoint,
  },
  {
    name: "Get Ticket Report",
    endpoint: GetTicketReportEndpoint,
  },
  {
    name: "Get Vehicle By Patron Ticket ID",
    endpoint: GetVehicleByPatronTicketIdEndpoint,
  },
  {
    name: "Get Vehicle By Patron Phone",
    endpoint: GetVehicleByPatronPhoneEndpoint,
  },
  {
    name: "Create Valet Ticket",
    endpoint: CreateValetTicketEndpoint,
  },
  {
    name: "Update Valet Ticket Status",
    endpoint: UpdateValetTicketStatusEndpoint,
  },
  {
    name: "Create Patron Rating",
    endpoint: CreatePatronRatingEndpoint,
  },
  {
    name: "Read Notification",
    endpoint: ReadNotificationEndpoint,
  },
  {
    name: "Unread Notification",
    endpoint: UnreadNotificationEndpoint,
  },
  {
    name: "Notification Hub",
    endpoint: NotificationHubEndpoint,
  },
  {
    name: "Valet Transaction",
    endpoint: ValetTransactionEndpoint,
  },
  {
    name: "Get Transaction Types",
    endpoint: GetTransactionTypesEndpoint,
  },
  {
    name: "Create Or Update Transaction Types",
    endpoint: CreateOrUpdateTransactionTypesEndpoint,
  },
  {
    name: "Delete Transaction Types",
    endpoint: DeleteTransactionTypesEndpoint,
  },
  {
    name: "Get Vehicle Dropdown Data",
    endpoint: GetVehicleDropdownDataEndpoint,
  },
  {
    name: "Create Or Update Brands And Models",
    endpoint: CreateOrUpdateBrandsAndModelsEndpoint,
  },
  {
    name: "Delete Brands With Models",
    endpoint: DeleteBrandsAndModelsEndpoint,
  },
  {
    name: "Delete Car Models",
    endpoint: DeleteModelsEndpoint,
  },
  {
    name: "Create Or Update Vehicle Types",
    endpoint: CreateOrUpdateVehicleTypesEndpoint,
  },
  {
    name: "Delete Vehicle Types",
    endpoint: DeleteVehicleTypesEndpoint,
  },
  {
    name: "Create Or Update Vehicle Colors",
    endpoint: CreateOrUpdateVehicleColorsEndpoint,
  },
  {
    name: "Delete Vehicle Colors",
    endpoint: DeleteVehicleColorsEndpoint,
  },
  {
    name: "Bulk Vehicles",
    endpoint: BulkVehiclesEndpoint,
  },
  {
    name: "Get Property Devices",
    endpoint: GetPropertyDevicesEndpoint,
  },
  {
    name: "Create Or Update Device",
    endpoint: CreateOrUpdateDeviceEndpoint,
  },
  {
    name: "Delete Device",
    endpoint: DeleteDeviceEndpoint,
  },
  {
    name: "Get Tips Report",
    endpoint: GetTipsReportEndpoint,
  },
  {
    name: "Get Survey Report",
    endpoint: GetSurveyReportEndpoint,
  },
  {
    name: "Get Patron Rating By ID",
    endpoint: GetPatronRatingByIdEndpoint,
  },
  {
    name: "Get All Terminals",
    endpoint: EvertecTerminalGetAllEndpoint,
  },
  {
    name: "Create Terminal",
    endpoint: EvertecTerminalCreateEndpoint,
  },
  {
    name: "Update Terminal",
    endpoint: EvertecTerminalUpdateEndpoint,
  },
  {
    name: "Delete Terminal",
    endpoint: EvertecTerminalDeleteEndpoint,
  },
  {
    name: "Evertec Void",
    endpoint: EvertecVoidEndpoint,
  },
  {
    name: "Evertec Refund",
    endpoint: EvertecRefundEndpoint,
  },
  {
    name: "Evertec ATH Movil Refund",
    endpoint: EvertecAthMovilRefundEndpoint,
  },
  {
    name: "Evertec Journal",
    endpoint: EvertecJournalEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.CONFIGURATION_GET,
    endpoint: PropertyConfigurationGetEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.CONFIGURATION_UPDATE,
    endpoint: PropertyConfigurationUpdateEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.FLOORS_GET_BY_PROPERTY,
    endpoint: PropertyFloorsGetByPropertyEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.FLOORS_GET_BY_ID,
    endpoint: PropertyFloorsGetByIdEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.FLOORS_CREATE,
    endpoint: PropertyFloorsCreateEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.FLOORS_UPDATE,
    endpoint: PropertyFloorsUpdateEndpoint,
  },
  {
    name: PARKING_FLOOR_ENDPOINTS.FLOORS_DELETE,
    endpoint: PropertyFloorsDeleteEndpoint,
  },
  {
    name: "KeyHub Get By Property",
    endpoint: KeyHubGetByPropertyEndpoint,
  },
  {
    name: "KeyHub Get By Id",
    endpoint: KeyHubGetByIdEndpoint,
  },
  {
    name: "KeyHub Create",
    endpoint: KeyHubCreateEndpoint,
  },
  {
    name: "KeyHub Update",
    endpoint: KeyHubUpdateEndpoint,
  },
  {
    name: "KeyHub Delete",
    endpoint: KeyHubDeleteEndpoint,
  },
  {
    name: "KeySlot Get By KeyHub",
    endpoint: KeySlotGetByKeyHubEndpoint,
  },
  {
    name: "KeySlot Get By Id",
    endpoint: KeySlotGetByIdEndpoint,
  },
  {
    name: "KeySlot Create",
    endpoint: KeySlotCreateEndpoint,
  },
  {
    name: "KeySlot Update",
    endpoint: KeySlotUpdateEndpoint,
  },
  {
    name: "KeySlot Delete",
    endpoint: KeySlotDeleteEndpoint,
  },
];

export async function PostContentData(
  endpointName: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  let data = [];
  try {
    const endpoint = Endpoints.find((e) => e.name === endpointName)?.endpoint;
    if (!endpoint) {
      throw new Error(`Endpoint not found for name '${endpointName}'`);
    }

    const headers = new Headers({
      "Content-Type": "application/json",
      Accept: "*/*",
    });

    const response = await fetch(`${endpoint}`, {
      method: "POST",
      headers: headers,
      cache: "no-store",
      body: JSON.stringify(body),
    });

    data = await response.json();
  } catch (err) {
    if (err instanceof Error) {
      console.log(err.name);
      console.log(err.message);
      console.log(err.stack);
    }
  }
  return Promise.resolve(data);
}

export async function GetContentData(
  endpointName: string
): Promise<Record<string, unknown>[]> {
  let data = [];
  try {
    const endpoint2 = Endpoints.filter(
      (e) => e.name?.toLowerCase() === endpointName?.toLowerCase()
    )[0]?.endpoint;
    if (!endpoint2) {
      throw new Error(`Endpoint not found for name '${endpointName}'`);
    }

    const res = await fetch(`${endpoint2}`, {
      method: "GET",
      cache: "no-store",
    });

    data = await res.json();
  } catch (err) {
    if (err instanceof Error) {
      console.error(err.name);
      console.error(err.message);
      console.error(err.stack);
    }
    return [];
  }
  return Promise.resolve(data);
}
