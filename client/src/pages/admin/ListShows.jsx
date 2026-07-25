import { useCallback, useEffect, useState } from "react"
import Loading from "../../components/Loading";
import Title from "../../components/admin/Title";
import { dateFormat } from "../../lib/dateFormat";
import { apiRequest } from "../../lib/api";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";
import { Trash2Icon } from "lucide-react";

const ListShows = () => {

  const currency = import.meta.env.VITE_CURRENCY || "₹"
  const { getToken } = useAuth()

  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingShowId, setDeletingShowId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const getAllShows = useCallback(async () => {
    try {
      const token = await getToken()
      const data = await apiRequest("/api/admin/all-shows", { token })
      setShows(data.shows || []);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [getToken])

  const handleDeleteShow = async () => {
    if (!deleteTarget) return
    
    try {
      setDeletingShowId(deleteTarget._id)
      const token = await getToken()
      const data = await apiRequest(`/api/admin/shows/${deleteTarget._id}`, {
        method: "DELETE",
        token,
      })
      toast.success(data.message)
      setShows((prev) => prev.filter((show) => show.movie._id !== data.deletedMovieId))
      setDeleteTarget(null)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setDeletingShowId("")
    }
  }

  useEffect(() => {
    getAllShows();
  },[getAllShows])

  return !loading ?(
    <>
      <Title text1="List" text2="Shows"/>
      <div className="max-w-4xl mt-6 overflow-x-auto">
        <table className="w-full border-collapse rounded-md overflow-hidden text-nowrap">
          <thead>
            <tr className="bg-primary/20 text-left text-white">
              <th className="p-2 font-medium pl-5">Movie Name</th>
              <th className="p-2 font-medium">Show Time </th>
              <th className="p-2 font-medium">Total Bookings</th>
              <th className="p-2 font-medium">Earnings</th>
              <th className="p-2 font-medium text-right pr-5">Action</th>
            </tr>
          </thead>
          <tbody className="text-sm font-light">
            {shows.map((show) => (
              <tr key={show._id} className="border-b border-primary/10 bg-primary/5 even:bg-primary/10">
                <td className="p-2 min-w-45 pl-5">{show.movie.title}</td>
                <td className="p-2">{dateFormat(show.showDateTime)}</td>
                <td className="p-2">{Object.keys(show.occupiedSeats || {}).length}</td>
                <td className="p-2">{currency} {Object.keys(show.occupiedSeats || {}).length * show.showPrice}</td>
                <td className="p-2 pr-5 text-right">
                  <button
                    onClick={() => setDeleteTarget(show)}
                    disabled={deletingShowId === show._id}
                    className="inline-flex items-center justify-center rounded-full bg-primary/15 p-2 text-primary hover:bg-primary hover:text-white transition disabled:opacity-60 disabled:cursor-not-allowed"
                    title="Delete movie"
                  >
                    <Trash2Icon className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-md rounded-lg border border-primary/20 bg-gray-900 p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Delete movie?</h2>
            <p className="mt-3 text-sm text-gray-300">
              This will remove {deleteTarget.movie.title} from all shows and delete its related bookings.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={Boolean(deletingShowId)}
                className="rounded-full border border-primary/40 px-5 py-2 text-sm font-medium disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteShow}
                disabled={Boolean(deletingShowId)}
                className="rounded-full bg-primary px-5 py-2 text-sm font-medium hover:bg-primary-dull disabled:opacity-60"
              >
                {deletingShowId ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  ) : <Loading />
}

export default ListShows
