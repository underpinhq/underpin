import Add01Icon from "@hugeicons/core-free-icons/Add01Icon"
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon"
import AlertCircleDef from "@hugeicons/core-free-icons/AlertCircleIcon"
import ApproximatelyEqualDef from "@hugeicons/core-free-icons/ApproximatelyEqualIcon"
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon"
import ArrowDown02Icon from "@hugeicons/core-free-icons/ArrowDown02Icon"
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon"
import ArrowLeftDoubleIcon from "@hugeicons/core-free-icons/ArrowLeftDoubleIcon"
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon"
import ArrowRightDoubleIcon from "@hugeicons/core-free-icons/ArrowRightDoubleIcon"
import ArrowUp01Icon from "@hugeicons/core-free-icons/ArrowUp01Icon"
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon"
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon"
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon"
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon"
import CancelCircleDef from "@hugeicons/core-free-icons/CancelCircleIcon"
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon"
import ComputerDef from "@hugeicons/core-free-icons/ComputerIcon"
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon"
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon"
import DragDropVerticalIcon from "@hugeicons/core-free-icons/DragDropVerticalIcon"
import File01Icon from "@hugeicons/core-free-icons/File01Icon"
import HelpCircleIcon from "@hugeicons/core-free-icons/HelpCircleIcon"
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon"
import Key01Icon from "@hugeicons/core-free-icons/Key01Icon"
import ListFilterIcon from "@hugeicons/core-free-icons/ListFilterIcon"
import Loading03Icon from "@hugeicons/core-free-icons/Loading03Icon"
import Logout03Icon from "@hugeicons/core-free-icons/Logout03Icon"
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon"
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon"
import MoreHorizontalCircle01Icon from "@hugeicons/core-free-icons/MoreHorizontalCircle01Icon"
import PlayDef from "@hugeicons/core-free-icons/PlayIcon"
import PlusSignCircleIcon from "@hugeicons/core-free-icons/PlusSignCircleIcon"
import Refresh01Icon from "@hugeicons/core-free-icons/Refresh01Icon"
import Remove01Icon from "@hugeicons/core-free-icons/Remove01Icon"
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon"
import Settings02Icon from "@hugeicons/core-free-icons/Settings02Icon"
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon"
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon"
import UnfoldMoreIcon from "@hugeicons/core-free-icons/UnfoldMoreIcon"
import type { ComponentProps } from "react"
import { icon } from "./icon"

// The glyphs the package's own components render, published as `@underpin/ui/icons` so an app
// draws the same concept with the same glyph and name. A glyph joins this set when a component
// here needs it, or when three products draw it for the same concept; any other glyph stays in
// the app's own icon module.
//
// Each glyph comes from its own module: the package root re-exports every Hugeicons glyph, which a
// dev server cannot tree-shake.

export const AlertIcon = icon(Alert02Icon, "AlertIcon")
export const AlertCircleIcon = icon(AlertCircleDef, "AlertCircleIcon")
export const ApproximatelyEqualIcon = icon(ApproximatelyEqualDef, "ApproximatelyEqualIcon")
export const ArrowDownIcon = icon(ArrowDown02Icon, "ArrowDownIcon")
export const ArrowUpIcon = icon(ArrowUp02Icon, "ArrowUpIcon")
export const ArrowUpRightIcon = icon(ArrowUpRight01Icon, "ArrowUpRightIcon")
export const CalendarIcon = icon(Calendar03Icon, "CalendarIcon")
export const CancelIcon = icon(Cancel01Icon, "CancelIcon")
export const CancelCircleIcon = icon(CancelCircleDef, "CancelCircleIcon")
export const CheckIcon = icon(Tick02Icon, "CheckIcon")
export const CheckCircleIcon = icon(CheckmarkCircle02Icon, "CheckCircleIcon")
export const ChevronDownIcon = icon(ArrowDown01Icon, "ChevronDownIcon")
export const ChevronsLeftIcon = icon(ArrowLeftDoubleIcon, "ChevronsLeftIcon")
export const ChevronsRightIcon = icon(ArrowRightDoubleIcon, "ChevronsRightIcon")
export const ChevronLeftIcon = icon(ArrowLeft01Icon, "ChevronLeftIcon")
export const ChevronRightIcon = icon(ArrowRight01Icon, "ChevronRightIcon")
export const ChevronUpIcon = icon(ArrowUp01Icon, "ChevronUpIcon")
export const ChevronsUpDownIcon = icon(UnfoldMoreIcon, "ChevronsUpDownIcon")
export const ComputerIcon = icon(ComputerDef, "ComputerIcon")
export const CopyIcon = icon(Copy01Icon, "CopyIcon")
export const DashIcon = icon(Remove01Icon, "DashIcon")
export const DeleteIcon = icon(Delete02Icon, "DeleteIcon")
export const FileIcon = icon(File01Icon, "FileIcon")
export const FilterIcon = icon(ListFilterIcon, "FilterIcon")
export const GripIcon = icon(DragDropVerticalIcon, "GripIcon")
export const HelpIcon = icon(HelpCircleIcon, "HelpIcon")
export const InfoIcon = icon(InformationCircleIcon, "InfoIcon")
export const KeyIcon = icon(Key01Icon, "KeyIcon")
export const LoadingIcon = icon(Loading03Icon, "LoadingIcon")
export const LogoutIcon = icon(Logout03Icon, "LogoutIcon")
export const MailIcon = icon(Mail01Icon, "MailIcon")
export const MoonIcon = icon(Moon02Icon, "MoonIcon")
// Filled: a hollow dot all but disappears at the size a menu trigger draws it.
export const MoreIcon = icon(MoreHorizontalCircle01Icon, "MoreIcon", { fill: "currentColor" })
export const PlayIcon = icon(PlayDef, "PlayIcon", { fill: "currentColor" })
export const PlusIcon = icon(Add01Icon, "PlusIcon")
export const PlusCircleIcon = icon(PlusSignCircleIcon, "PlusCircleIcon")
export const RefreshIcon = icon(Refresh01Icon, "RefreshIcon")
export const SearchIcon = icon(Search01Icon, "SearchIcon")
export const SettingsIcon = icon(Settings02Icon, "SettingsIcon")
export const SunIcon = icon(Sun03Icon, "SunIcon")

interface SidebarIconProps extends ComponentProps<"svg"> {
  /** Fills the panel's left pane, for the toggle of a drawer that is open. */
  open?: boolean
}

/**
 * The phone shell's drawer toggle: an outlined panel whose left pane is filled in both states,
 * wide while the drawer is open and narrowed to a bar while it is closed. Hand drawn, since
 * Hugeicons' free set has no panel glyph in this style.
 */
export function SidebarIcon({ open, ...props }: SidebarIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="4" width="18" height="16" rx="4.5" />
      {/* The pane keeps its left edge, its height and its fill in both states, so opening the
          drawer only widens it. `rx` clamps itself to half the width at the narrow end. */}
      <rect
        x="6.25"
        y="7.5"
        width={open ? 4 : 1.5}
        height="9"
        rx="1.25"
        fill="currentColor"
        stroke="none"
        className="transition-[width] duration-150 ease-out-expo motion-reduce:transition-none"
      />
    </svg>
  )
}
