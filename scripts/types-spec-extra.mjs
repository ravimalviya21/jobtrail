// Views and RPC functions for the offline type generator (see gen-types-offline.mjs).
export const views = {};

export const functions = {
  clear_sample_data: { args: [], returns: { type: "undefined" } },
  load_sample_data: { args: [], returns: { type: "undefined" } },
  move_application: {
    args: [
      ["p_id", "string"],
      ["p_ordered_ids", "string[]"],
      ["p_status", 'Database["public"]["Enums"]["application_status"]'],
    ],
    returns: { type: "undefined" },
  },
};
