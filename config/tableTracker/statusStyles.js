function getStatusClass(status) {
  switch (status) {
    case "In Review":
      return "bg-yellow-100 text-yellow-800";
    case "Failed":
    case "Rejected":
      return "bg-red-100 text-red-800";
    case "Hired":
      return "bg-green-100 text-green-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

function getInterviewClass(status) {
  switch (status) {
    case "No Interview":
    case "Pending":
      return "bg-gray-100 text-gray-800";
    case "Scheduled":
      return "bg-orange-100 text-orange-800";
    case "Passed":
      return "bg-purple-100 text-purple-800";
    case "Rejected":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}
