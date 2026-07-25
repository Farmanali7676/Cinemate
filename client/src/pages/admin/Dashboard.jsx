import { ChartLineIcon, CircleDollarSignIcon, PlayCircleIcon, StarIcon, Trash2Icon, UsersIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react"
import Title from "../../components/admin/Title";
import Loading from '../../components/Loading'
import BlurCircle from '../../components/BlurCircle'
import {dateFormat} from "../../lib/dateFormat"
import { apiRequest, getImageUrl } from "../../lib/api";
import { useAuth } from "@clerk/react";
import toast from "react-hot-toast";

const Dashboard = () => {

  const currency = import.meta.env.VITE_CURRENCY || "₹"
  const { getToken } = useAuth()

  const [dashboardData, setDashboardData] = useState({
    totalBookings: 0,
    totalRevenue: 0,
    activeShows: [],
    totalUser: 0
  });
  const [loading, setLoading] = useState(true);
  const [deletingShowId, setDeletingShowId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const dashboardCards = [
    {title: "Total Bookings", value: dashboardData.totalBookings || "0", icon: ChartLineIcon},
    {title: "Total Revenue", value: `${currency}${dashboardData.totalRevenue || 0}`, icon: CircleDollarSignIcon},
    {title: "Active Shows", value: dashboardData.activeShows.length || "0", icon: PlayCircleIcon},
    {title: "Total Users", value: dashboardData.totalUser || "0", icon: UsersIcon}
  ]

  const fetchDashboardData = useCallback(async () => {
    try {
      const token = await getToken()
      const data = await apiRequest("/api/admin/dashboard", { token })
      setDashboardData(data.dashboardData)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }, [getToken]);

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
      setDashboardData((prev) => ({
        ...prev,
        activeShows: prev.activeShows.filter((show) => show.movie._id !== data.deletedMovieId),
      }))
      setDeleteTarget(null)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setDeletingShowId("")
    }
  }

  useEffect(() => {
    fetchDashboardData();
  },[fetchDashboardData]);

  return !loading ?(
    <>
      <Title text1="Admin" text2="Dashboard" />
      <div className="relative flex flex-wrap gap-4 mt-6" >
        <BlurCircle top='-100px' left='0'/>
        <div className="flex flex-wrap gap-4 w-full" >
          {dashboardCards.map((card, index) =>(
            <div key={index} className="flex items-center justify-between px-4 py-3 bg-primary/10 border border-primary/20 rounded-md max-w-50 w-full" >
              <div>
                <h1 className="text-sm" >{card.title}</h1>
                <p className="text-xl font-medium mt-1" >{card.value}</p>
              </div>
              <card.icon className="w-6 h-6" />
            </div>
          ))}
        </div>
      </div>
      <p className="mt-10 text-lg font-medium" >Active Shows</p>
      <div className="relative flex flex-wrap gap-6 mt-4 max-w-5xl" >
        <BlurCircle top="100px" left="-10%" />
        {dashboardData.activeShows.map((show) => (
          <div key={show._id} className="w-55 rounded-lg overflow-hidden h-full pb-3 bg-primary/10 border border-primary/20 hover:-translate-y-1 transition duration-300" >
            <div className="relative">
              <img src={getImageUrl(show.movie.poster_path)} alt="" className="h-60 w-full object-cover" />
              <button
                onClick={() => setDeleteTarget(show)}
                disabled={deletingShowId === show._id}
                className="absolute top-2 right-2 rounded-full bg-black/70 p-2 text-white hover:bg-primary transition disabled:opacity-60 disabled:cursor-not-allowed"
                title="Delete movie"
              >
                <Trash2Icon className="h-4 w-4" />
              </button>
            </div>
            <p className="font-medium p-2 truncate" >{show.movie.title}
            </p>
            <div className="flex items-center justify-between px-2">
              <p className="text-lg font-medium">{currency} {show.showPrice}</p>
              <p className="flex items-center gap-1 text-sm text-gray-400 mt-1 pr-1">
                <StarIcon className="w-4 h-4 text-primary fill-primary"/>
                {show.movie.vote_average.toFixed(1)}
              </p>
            </div>
            <p className="px-2 pt-2 text-sm text-gray-500">{dateFormat(show.showDateTime)}</p>
          </div>
        ))}
      </div>
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-md rounded-lg border border-primary/20 bg-gray-900 p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Delete movie?</h2>
            <p className="mt-3 text-sm text-gray-300">
              This will remove {deleteTarget.movie.title} from admin shows and delete its related bookings.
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

export default Dashboard
